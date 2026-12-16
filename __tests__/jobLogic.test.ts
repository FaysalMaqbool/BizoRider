import {configureStore} from '@reduxjs/toolkit';
import jobReducer, {
  completeCurrentStop,
  completeJob,
  recordJobSample,
  startJob,
} from '@/features/job/jobSlice';
import {
  appendRoutePoint,
  isInsidePremises,
  SHOP_PREMISES_RADIUS_M,
} from '@/features/job/jobLogic';
import type {OrderListItem} from '@/types/api';
import type {TripPoint} from '@/utils/tripDistance';

const orders: OrderListItem[] = [
  {
    InvoiceNumber: 'A',
    InvoiceDate: '2026-10-05',
    BuyerName: 'First',
    NetAmount: 10,
    DeliveryStatus: 1,
    BillType: 1,
    FiscalSpanID: 'F1',
  },
  {
    InvoiceNumber: 'B',
    InvoiceDate: '2026-10-05',
    BuyerName: 'Second',
    NetAmount: 20,
    DeliveryStatus: 1,
    BillType: 1,
    FiscalSpanID: 'F2',
  },
];

const shop = {latitude: 24.7136, longitude: 46.6753};

describe('job sequence', () => {
  const store = () =>
    configureStore({
      reducer: {job: jobReducer},
    });

  it('keeps only the first order active and advances in order', () => {
    const state = store();
    state.dispatch(startJob({orders, shop}));
    const started = state.getState().job.active;
    expect(started?.stops.map(stop => stop.status)).toEqual(['active', 'pending']);
    expect(started?.phase).toBe('delivering');

    state.dispatch(completeCurrentStop());
    const mid = state.getState().job.active;
    expect(mid?.stops.map(stop => stop.status)).toEqual(['completed', 'active']);
    expect(mid?.phase).toBe('delivering');

    state.dispatch(completeCurrentStop());
    const returning = state.getState().job.active;
    expect(returning?.phase).toBe('returning');
    expect(returning?.stops.every(stop => stop.status === 'completed')).toBe(true);
  });

  it('finishes only after the rider is back at the shop', () => {
    const state = store();
    state.dispatch(startJob({orders: [orders[0]], shop}));
    state.dispatch(completeCurrentStop());

    state.dispatch(
      recordJobSample({
        latitude: shop.latitude + 0.02,
        longitude: shop.longitude,
        accuracy: 8,
        timestamp: 1_000,
      }),
    );
    expect(
      isInsidePremises(
        state.getState().job.active!.lastAccepted!,
        state.getState().job.active!.shop,
      ),
    ).toBe(false);

    state.dispatch(
      recordJobSample({
        latitude: shop.latitude + 0.0002,
        longitude: shop.longitude,
        accuracy: 8,
        // 2.2 km back to the shop in 5 minutes: a real ride, not a GPS spike.
        timestamp: 301_000,
      }),
    );
    const point = state.getState().job.active!.lastAccepted!;
    expect(isInsidePremises(point, state.getState().job.active!.shop)).toBe(true);
    expect(state.getState().job.active!.shop.radiusMeters).toBe(
      SHOP_PREMISES_RADIUS_M,
    );

    state.dispatch(
      completeJob({
        endedAt: '2026-10-05T12:10:00.000Z',
        autoCompleted: true,
        fuelAmount: null,
        ratePerKm: null,
        currency: null,
        truckCode: null,
      }),
    );
    expect(state.getState().job.active).toBeNull();
    expect(state.getState().job.history).toHaveLength(0);
  });
});

describe('appendRoutePoint', () => {
  it('keeps the start and the end of a long route', () => {
    let points: TripPoint[] = [];
    for (let i = 0; i < 800; i++) {
      points = appendRoutePoint(
        points,
        {latitude: 24 + i * 0.0001, longitude: 46, timestamp: i * 1000},
        Infinity,
        20,
      );
    }
    expect(points.length).toBeLessThanOrEqual(20);
    expect(points[0].timestamp).toBe(0);
    expect(points[points.length - 1].timestamp).toBe(799 * 1000);
  });

  it('never thins points that are not uploaded yet', () => {
    let points: TripPoint[] = [];
    const syncedThrough = 99 * 1000;
    for (let i = 0; i < 800; i++) {
      points = appendRoutePoint(
        points,
        {latitude: 24 + i * 0.0001, longitude: 46, timestamp: i * 1000},
        syncedThrough,
        20,
      );
    }
    const unsynced = points.filter(point => point.timestamp > syncedThrough);
    expect(unsynced).toHaveLength(700);
    expect(points[0].timestamp).toBe(0);
    // Last uploaded point stays as the anchor for DistanceFromPrevious.
    expect(points.some(point => point.timestamp === syncedThrough)).toBe(true);
  });
});
