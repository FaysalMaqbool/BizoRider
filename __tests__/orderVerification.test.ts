import jobReducer, {
  jobAssigned,
  setOrderVerified,
  startJob,
} from '@/features/job/jobSlice';
import type {JobState} from '@/features/job/jobTypes';

const initial = (): JobState => jobReducer(undefined, {type: 'init'});

describe('order verification before starting a job', () => {
  it('marks and unmarks orders for the assigned job', () => {
    let state = jobReducer(initial(), jobAssigned({jobId: 'J1'}));
    state = jobReducer(state, setOrderVerified({jobId: 'J1', orderCode: 'A', verified: true}));
    state = jobReducer(state, setOrderVerified({jobId: 'J1', orderCode: 'B', verified: true}));
    state = jobReducer(state, setOrderVerified({jobId: 'J1', orderCode: 'A', verified: true}));
    expect(state.verifiedOrders).toEqual({jobId: 'J1', codes: ['B', 'A']});

    state = jobReducer(state, setOrderVerified({jobId: 'J1', orderCode: 'B', verified: false}));
    expect(state.verifiedOrders).toEqual({jobId: 'J1', codes: ['A']});
  });

  it('drops checks from a previous job when a new job is verified', () => {
    let state = jobReducer(
      initial(),
      setOrderVerified({jobId: 'J1', orderCode: 'A', verified: true}),
    );
    state = jobReducer(state, setOrderVerified({jobId: 'J2', orderCode: 'X', verified: true}));
    expect(state.verifiedOrders).toEqual({jobId: 'J2', codes: ['X']});
  });

  it('clears verification once the job starts', () => {
    let state = jobReducer(initial(), jobAssigned({jobId: 'J1'}));
    state = jobReducer(state, setOrderVerified({jobId: 'J1', orderCode: 'A', verified: true}));
    state = jobReducer(
      state,
      startJob({
        orders: [
          {
            InvoiceNumber: 'A',
            InvoiceDate: '2026-11-27',
            BuyerName: 'Buyer',
            NetAmount: 100,
            DeliveryStatus: 1,
            BillType: 0,
            FiscalSpanID: '0',
          },
        ],
        shop: {latitude: 0, longitude: 0},
      }),
    );
    expect(state.verifiedOrders).toBeNull();
    expect(state.active?.serverJobId).toBe('J1');
  });
});
