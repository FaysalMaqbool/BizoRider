import axios from 'axios';
import {configureStore} from '@reduxjs/toolkit';
import {api} from '@/features/api/apiSlice';
import {parseRiderJobsTotal} from '@/utils/riderApi';

const makeStore = () =>
  configureStore({
    reducer: {[api.reducerPath]: api.reducer},
    middleware: getDefault =>
      getDefault({serializableCheck: false}).concat(api.middleware),
  });

const rows = (from: number, count: number, total: number) => ({
  Total: 0,
  Data: Array.from({length: count}, (_, i) => ({RiderJobId: `J${from + i}`, Total: total})),
});

describe('rider job pages', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads the total from the rows', () => {
    expect(parseRiderJobsTotal(rows(1, 2, 23))).toBe(23);
    expect(parseRiderJobsTotal({Total: 0, Data: []})).toBeNull();
  });

  it('asks for page 2 and stops once every job is loaded', async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    const request = jest
      .spyOn(axios, 'request')
      .mockResolvedValueOnce({status: 200, data: rows(1, 2, 3)})
      .mockResolvedValueOnce({status: 200, data: rows(3, 2, 3)});
    const store = makeStore();
    const arg = {token: 't', riderCode: 'R1', pageSize: 2};
    const sub = store.dispatch(api.endpoints.getRiderJobPages.initiate(arg));
    await sub;
    await store.dispatch(
      api.endpoints.getRiderJobPages.initiate(arg, {direction: 'forward'}),
    );
    const urls = request.mock.calls.map(call => String(call[0].url));
    expect(urls[0]).toContain('skip=1&next=2');
    expect(urls[1]).toContain('skip=2&next=2');
    const state = api.endpoints.getRiderJobPages.select(arg)(store.getState());
    expect(state.data?.pages).toHaveLength(2);
    expect(state.hasNextPage).toBe(false);
    sub.unsubscribe();
    store.dispatch(api.util.resetApiState());
    await new Promise(resolve => setTimeout(resolve, 20));
  });
});
