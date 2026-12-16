import axios, {AxiosError, AxiosHeaders} from 'axios';
import {configureStore} from '@reduxjs/toolkit';
import authReducer, {setCredentials} from '@/features/auth/authSlice';
import notificationsReducer from '@/features/notifications/notificationsSlice';
import outboxReducer from '@/features/outbox/outboxSlice';
import {
  flushOutbox,
  isRetriable,
  markOrdersInProgress,
  submitOrderUpdate,
} from '@/features/outbox/outboxSync';
import {api} from '@/features/api/apiSlice';

const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
      outbox: outboxReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: getDefault =>
      getDefault({serializableCheck: false}).concat(api.middleware),
  });

let mockStore = makeStore();
jest.mock('@/store', () => ({
  get store() {
    return mockStore;
  },
}));

const networkDown = () =>
  new AxiosError('Network Error', 'ERR_NETWORK', undefined, undefined, undefined);
const httpError = (status: number) =>
  new AxiosError('Bad', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Bad',
    data: {ReturnMessage: 'Order already closed'},
    headers: {},
    config: {headers: new AxiosHeaders()},
  });

const delivered = {
  kind: 'resStatus' as const,
  orderCode: 'FAO-1',
  fiscalSpanId: '0',
  status: 3,
  riderJobId: 'T1',
  deliveredOn: '2026-11-25T10:00:00.000Z',
  isPaid: true,
};

describe('order update outbox', () => {
  let request: jest.SpyInstance;

  beforeEach(() => {
    mockStore = makeStore();
    mockStore.dispatch(
      setCredentials({
        token: 'tok',
        user: {
          Token: 'tok',
          RiderCode: 'R1',
          TrueName: 'Rider',
          PrimaryPhone: '',
          IsAdmin: false,
        },
      } as never),
    );
    request = jest.spyOn(axios, 'request');
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    mockStore.dispatch(api.util.resetApiState());
    // Let RTK Query's internal cleanup timers fire before Jest tears down.
    await new Promise(resolve => setTimeout(resolve, 20));
    jest.restoreAllMocks();
  });

  it('classifies retriable errors', () => {
    expect(isRetriable({message: 'Network Error'})).toBe(true);
    expect(isRetriable({status: 503})).toBe(true);
    expect(isRetriable({status: 401})).toBe(true);
    expect(isRetriable({status: 400})).toBe(false);
  });

  it('sends right away when online', async () => {
    request.mockResolvedValueOnce({status: 200, data: {IsSuccess: true}});
    await expect(submitOrderUpdate(delivered)).resolves.toBe('sent');
    expect(mockStore.getState().outbox.items).toHaveLength(0);
  });

  it('queues when offline, keeps order, and flushes later', async () => {
    request.mockRejectedValue(networkDown());
    await expect(submitOrderUpdate(delivered)).resolves.toBe('queued');
    // Second update for the same order waits behind the first.
    await expect(
      submitOrderUpdate({kind: 'resDistance', orderCode: 'FAO-1', totalDistanceKm: 2.5}),
    ).resolves.toBe('queued');
    await flushOutbox();

    const queued = mockStore.getState().outbox.items;
    expect(queued.map(item => item.kind)).toEqual(['resStatus', 'resDistance']);
    expect(queued[0].riderCode).toBe('R1');
    expect(queued[0]).toMatchObject({deliveredOn: delivered.deliveredOn});

    request.mockReset();
    request.mockResolvedValue({status: 200, data: {IsSuccess: true}});
    await flushOutbox();
    expect(mockStore.getState().outbox.items).toHaveLength(0);
    const urls = request.mock.calls.map(call => String(call[0].url));
    expect(urls[0]).toContain('UpdateResOrderRiderDeliveryStatus');
    expect(urls[0]).toContain('&status=3');
    expect(urls[1]).toContain('UpdateResOrderCoverDistance');
  });

  const sentUrls = () => request.mock.calls.map(call => String(call[0].url));

  it('marks every order of a started job In Progress', async () => {
    request.mockResolvedValue({status: 200, data: {IsSuccess: true}});
    await markOrdersInProgress([{orderCode: 'A'}, {orderCode: 'B'}], 'T1');
    expect(sentUrls()).toHaveLength(2);
    for (const [index, code] of ['A', 'B'].entries()) {
      expect(sentUrls()[index]).toContain(`orderCode=${code}&`);
      expect(sentUrls()[index]).toContain('&status=2&riderJobId=T1');
    }
    expect(mockStore.getState().outbox.items).toHaveLength(0);
  });

  it('never sends In Progress after the order is delivered', async () => {
    request.mockRejectedValue(networkDown());
    await markOrdersInProgress([{orderCode: 'FAO-1'}, {orderCode: 'FAO-2'}], 'T1');
    await submitOrderUpdate(delivered);
    await flushOutbox();

    request.mockReset();
    request.mockResolvedValue({status: 200, data: {IsSuccess: true}});
    await flushOutbox();
    expect(sentUrls()).toHaveLength(2);
    expect(sentUrls()[0]).toMatch(/orderCode=FAO-1&.*status=3/);
    expect(sentUrls()[1]).toMatch(/orderCode=FAO-2&.*status=2/);
  });

  it('sends a delivery tapped while In Progress is still in flight afterwards', async () => {
    let finish: (value: unknown) => void = () => {};
    request.mockReturnValueOnce(new Promise(resolve => (finish = resolve)));
    request.mockResolvedValue({status: 200, data: {IsSuccess: true}});
    const started = markOrdersInProgress([{orderCode: 'FAO-1'}], 'T1');
    await expect(submitOrderUpdate(delivered)).resolves.toBe('queued');
    expect(sentUrls()).toHaveLength(1);
    finish({status: 200, data: {IsSuccess: true}});
    await started;
    expect(sentUrls()[0]).toContain('status=2');
    expect(sentUrls()[1]).toContain('status=3');
  });

  it('does not bother the rider when In Progress is refused', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    request.mockRejectedValue(httpError(400));
    await markOrdersInProgress([{orderCode: 'A'}, {orderCode: 'B'}], 'T1');
    expect(sentUrls()).toHaveLength(2);
    expect(mockStore.getState().outbox.items).toHaveLength(0);
    expect(mockStore.getState().notifications.items).toHaveLength(0);
  });

  it('does not queue a rejected update and notifies the rider', async () => {
    request.mockRejectedValueOnce(httpError(400));
    await expect(submitOrderUpdate(delivered)).rejects.toThrow('Order already closed');
    expect(mockStore.getState().outbox.items).toHaveLength(0);
    expect(mockStore.getState().notifications.items[0].orderId).toBe('FAO-1');
  });
});
