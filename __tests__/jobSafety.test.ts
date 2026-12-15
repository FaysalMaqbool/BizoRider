import jobReducer, {
  completeCurrentStop,
  jobAssigned,
  requestJobFinish,
  startJob,
} from '@/features/job/jobSlice';
import {stopLegKm} from '@/features/job/jobLogic';
import {logout, setCredentials} from '@/features/auth/authSlice';
import {reportUnauthorized, setupApiClient} from '@/services/apiClient';
import type {RootState} from '@/store';
import type {OrderListItem} from '@/types/api';

const order = (code: string): OrderListItem => ({
  InvoiceNumber: code,
  InvoiceDate: '2026-11-30',
  BuyerName: code,
  NetAmount: 100,
  DeliveryStatus: 1,
  BillType: 0,
  FiscalSpanID: '0',
});

const shop = {latitude: 24.86, longitude: 67.0};

const running = () =>
  jobReducer(
    undefined,
    startJob({orders: [order('A'), order('B')], shop, serverJobId: 'J1', riderCode: 'R1'}),
  );

const user = (riderCode: string) => ({
  Token: `token-${riderCode}`,
  RiderCode: riderCode,
  TrueName: riderCode,
  PrimaryPhone: '',
  IsAdmin: false,
});

describe('one job at a time', () => {
  it('does not replace a running job with another one', () => {
    const state = jobReducer(
      running(),
      startJob({orders: [order('X')], shop, serverJobId: 'J2', riderCode: 'R1'}),
    );
    expect(state.active?.serverJobId).toBe('J1');
    expect(state.active?.stops.map(stop => stop.invoiceNumber)).toEqual(['A', 'B']);
  });
});

describe('completing a stop twice', () => {
  it('never skips the next stop when a server refresh completed it first', () => {
    // The order list refresh marks A delivered, then the rider's own tap lands.
    let state = jobReducer(running(), completeCurrentStop({invoiceNumber: 'A'}));
    state = jobReducer(state, completeCurrentStop({billedMeters: 500, invoiceNumber: 'A'}));

    const stops = state.active?.stops.map(stop => [stop.invoiceNumber, stop.status]);
    expect(stops).toEqual([
      ['A', 'completed'],
      ['B', 'active'],
    ]);
    expect(state.active?.phase).toBe('delivering');
  });
});

describe('finishing a job by hand', () => {
  it('is only possible once every order is delivered', () => {
    let state = jobReducer(running(), requestJobFinish());
    expect(state.active?.finishRequested).toBeUndefined();

    state = jobReducer(state, completeCurrentStop());
    state = jobReducer(state, completeCurrentStop());
    state = jobReducer(state, requestJobFinish());
    expect(state.active?.phase).toBe('returning');
    expect(state.active?.finishRequested).toBe(true);
  });
});

describe('a running job and the session', () => {
  it('survives logout so it can still reach the server', () => {
    const state = jobReducer(running(), logout());
    expect(state.active?.serverJobId).toBe('J1');
    expect(state.assignedJobId).toBeNull();
  });

  it('is kept when the same rider signs in again', () => {
    const state = jobReducer(
      jobReducer(running(), logout()),
      setCredentials({user: user('R1')}),
    );
    expect(state.active?.serverJobId).toBe('J1');
  });

  it('is dropped when a different rider signs in on the phone', () => {
    const state = jobReducer(
      jobReducer(running(), logout()),
      setCredentials({user: user('R2')}),
    );
    expect(state.active).toBeNull();
  });
});

describe('401 responses', () => {
  const setup = (token: string | null) => {
    const onUnauthorized = jest.fn();
    setupApiClient(() => ({auth: {token}}) as unknown as RootState, onUnauthorized);
    return onUnauthorized;
  };

  it('signs out when the current token is refused', () => {
    const onUnauthorized = setup('abc');
    reportUnauthorized('Bearer abc');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('ignores a late 401 for an older session', () => {
    const onUnauthorized = setup('new-token');
    reportUnauthorized('old-token');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('ignores a 401 when nobody is signed in (wrong password)', () => {
    const onUnauthorized = setup(null);
    reportUnauthorized(undefined);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('a new assignment during a running job', () => {
  it('never takes over the running job id', () => {
    const legacy = jobReducer(
      undefined,
      startJob({orders: [order('A')], shop, riderCode: 'R1'}),
    );
    expect(legacy.active?.serverJobId).toBeNull();
    const state = jobReducer(legacy, jobAssigned({jobId: 'J9'}));
    expect(state.active?.serverJobId).toBeNull();
    expect(state.assignedJobId).toBe('J9');
  });
});

describe('distance per delivered order', () => {
  it('bills each order only its own leg', () => {
    let state = running();
    state = {...state, active: {...state.active!, billedMeters: 3000}};
    expect(stopLegKm(state.active!)).toBe(3);

    state = jobReducer(state, completeCurrentStop({billedMeters: 3000}));
    state = {...state, active: {...state.active!, billedMeters: 5000}};
    expect(stopLegKm(state.active!)).toBe(2);
  });
});
