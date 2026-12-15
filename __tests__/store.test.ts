import {configureStore} from '@reduxjs/toolkit';
import authReducer, {setCredentials, setHasSeenIntro, logout} from '@/features/auth/authSlice';
import deliveryReducer, {
  startDelivery,
  setDeliveryStep,
  clearDelivery,
} from '@/features/delivery/deliverySlice';
import {api} from '@/features/api/apiSlice';
import tripReducer, {startTrip, recordGpsSample, completeTrip} from '@/features/trip/tripSlice';
import type {UserData, OrderListItem} from '@/types/api';

const mockUser: UserData = {
  Token: 'test-token',
  RiderCode: 'R001',
  TrueName: 'Test Rider',
  PrimaryPhone: '1234567890',
  IsAdmin: false,
};

const mockOrder: OrderListItem = {
  InvoiceNumber: 'INV-001',
  InvoiceDate: '2026-07-31',
  BuyerName: 'Test Buyer',
  NetAmount: 1000,
  DeliveryStatus: 1,
  BillType: 1,
  FiscalSpanID: 'FS1',
};

const createTestStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      delivery: deliveryReducer,
      trip: tripReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware().concat(api.middleware),
  });

describe('authSlice', () => {
  it('stores credentials on login', () => {
    const store = createTestStore();
    store.dispatch(setCredentials({user: mockUser, domainUrl: 'test.squarecod.com'}));
    const state = store.getState().auth;
    expect(state.token).toBe('test-token');
    expect(state.user?.RiderCode).toBe('R001');
    expect(state.domainUrl).toBe('test.squarecod.com');
  });

  it('clears state on logout', () => {
    const store = createTestStore();
    store.dispatch(setCredentials({user: mockUser}));
    store.dispatch(logout());
    const state = store.getState().auth;
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
  });

  it('does not show the intro again after logout', () => {
    const store = createTestStore();
    store.dispatch(setHasSeenIntro(true));
    store.dispatch(setCredentials({user: mockUser}));
    store.dispatch(logout());
    expect(store.getState().auth.hasSeenIntro).toBe(true);
  });
});

describe('deliverySlice', () => {
  it('starts and advances delivery steps', () => {
    const store = createTestStore();
    store.dispatch(startDelivery({order: mockOrder}));
    expect(store.getState().delivery.active?.step).toBe('assigned');

    store.dispatch(setDeliveryStep('enRoute'));
    expect(store.getState().delivery.active?.step).toBe('enRoute');

    store.dispatch(clearDelivery());
    expect(store.getState().delivery.active).toBeNull();
  });
});

describe('api slice', () => {
  it('defines auth, order, and trip endpoints', () => {
    expect(api.endpoints.login).toBeDefined();
    expect(api.endpoints.checkDomain).toBeDefined();
    expect(api.endpoints.getOrders).toBeDefined();
    expect(api.endpoints.getOrderDetail).toBeDefined();
    expect(api.endpoints.updateOrderStatus).toBeDefined();
    expect(api.endpoints.getRiderVehicleRate).toBeDefined();
    expect(api.endpoints.submitDeliveryTrip).toBeDefined();
    expect(api.endpoints.startRiderJob).toBeDefined();
    expect(api.endpoints.completeRiderJob).toBeDefined();
    expect(api.endpoints.getRiderJobs).toBeDefined();
    expect(api.endpoints.getRiderJobSequence).toBeDefined();
    expect(api.endpoints.saveRiderTracking).toBeDefined();
    expect(api.endpoints.getRiderTracking).toBeDefined();
    expect(api.endpoints.getResOrders).toBeDefined();
    expect(api.endpoints.updateResOrderStatus).toBeDefined();
    expect(api.endpoints.getResRiderDashboard).toBeDefined();
  });
});

describe('tripSlice', () => {
  it('tracks billed metres only while a trip is active', () => {
    const store = createTestStore();
    store.dispatch(startTrip({invoiceNumber: 'INV-001'}));
    store.dispatch(
      recordGpsSample({
        latitude: 24.7136,
        longitude: 46.6753,
        accuracy: 8,
        timestamp: 0,
      }),
    );
    store.dispatch(
      recordGpsSample({
        latitude: 24.71385,
        longitude: 46.6753,
        accuracy: 8,
        timestamp: 12_000,
      }),
    );
    expect(store.getState().trip.active?.billedMeters).toBeGreaterThan(15);

    store.dispatch(
      completeTrip({
        fuelAmount: 12,
        ratePerKm: 2,
        truckCode: 'T-1',
        currency: 'SAR',
      }),
    );
    expect(store.getState().trip.active).toBeNull();
    expect(store.getState().trip.history[0].fuelAmount).toBe(12);
    expect(store.getState().trip.history[0].invoiceNumber).toBe('INV-001');
  });
});
