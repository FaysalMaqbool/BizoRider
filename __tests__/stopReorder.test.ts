import jobReducer, {
  completeCurrentStop,
  jobAssigned,
  moveActiveStop,
  setPlannedOrder,
  startJob,
} from '@/features/job/jobSlice';
import {applyPlannedOrder, moveCode} from '@/features/job/jobLogic';
import type {JobState} from '@/features/job/jobTypes';
import type {OrderListItem} from '@/types/api';

const order = (code: string): OrderListItem => ({
  InvoiceNumber: code,
  InvoiceDate: '2026-11-27',
  BuyerName: code,
  NetAmount: 100,
  DeliveryStatus: 1,
  BillType: 0,
  FiscalSpanID: '0',
});

const started = (): JobState => {
  const initial = jobReducer(undefined, {type: 'init'});
  return jobReducer(
    jobReducer(initial, jobAssigned({jobId: 'J1'})),
    startJob({orders: ['A', 'B', 'C', 'D'].map(order), shop: {latitude: 0, longitude: 0}}),
  );
};

const summary = (state: JobState) =>
  state.active?.stops.map(stop => `${stop.sequence}${stop.invoiceNumber}:${stop.status}`);

describe('moveCode', () => {
  it('moves up, down, first and last', () => {
    expect(moveCode(['A', 'B', 'C'], 'C', 'up')).toEqual(['A', 'C', 'B']);
    expect(moveCode(['A', 'B', 'C'], 'A', 'down')).toEqual(['B', 'A', 'C']);
    expect(moveCode(['A', 'B', 'C'], 'C', 'first')).toEqual(['C', 'A', 'B']);
    expect(moveCode(['A', 'B', 'C'], 'A', 'last')).toEqual(['B', 'C', 'A']);
  });

  it('returns the same list when the move is not possible', () => {
    const codes = ['A', 'B'];
    expect(moveCode(codes, 'A', 'up')).toBe(codes);
    expect(moveCode(codes, 'B', 'last')).toBe(codes);
    expect(moveCode(codes, 'Z', 'first')).toBe(codes);
  });
});

describe('applyPlannedOrder', () => {
  it('follows the plan and keeps unplanned items after it', () => {
    const items = ['A', 'B', 'C', 'D'];
    expect(applyPlannedOrder(items, item => item, ['C', 'A'])).toEqual(['C', 'A', 'B', 'D']);
    expect(applyPlannedOrder(items, item => item, null)).toBe(items);
  });
});

describe('reordering before a job starts', () => {
  it('stores the plan and clears it when the job starts', () => {
    let state = jobReducer(undefined, {type: 'init'});
    state = jobReducer(state, setPlannedOrder({jobId: 'J1', codes: ['B', 'A']}));
    expect(state.plannedOrder).toEqual({jobId: 'J1', codes: ['B', 'A']});
    state = jobReducer(
      state,
      startJob({orders: [order('B'), order('A')], shop: {latitude: 0, longitude: 0}}),
    );
    expect(state.plannedOrder).toBeNull();
    expect(summary(state)).toEqual(['1B:active', '2A:pending']);
  });
});

describe('reordering a running job', () => {
  it('makes the moved stop active when it goes first', () => {
    const state = jobReducer(started(), moveActiveStop({invoiceNumber: 'C', direction: 'first'}));
    expect(summary(state)).toEqual(['1C:active', '2A:pending', '3B:pending', '4D:pending']);
  });

  it('moves the current stop to last', () => {
    const state = jobReducer(started(), moveActiveStop({invoiceNumber: 'A', direction: 'last'}));
    expect(summary(state)).toEqual(['1B:active', '2C:pending', '3D:pending', '4A:pending']);
  });

  it('never moves delivered stops', () => {
    let state = jobReducer(started(), completeCurrentStop());
    state = jobReducer(state, moveActiveStop({invoiceNumber: 'D', direction: 'first'}));
    expect(summary(state)).toEqual(['1A:completed', '2D:active', '3B:pending', '4C:pending']);
    state = jobReducer(state, moveActiveStop({invoiceNumber: 'A', direction: 'last'}));
    expect(summary(state)?.[0]).toBe('1A:completed');
  });
});
