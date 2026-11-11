import {configureStore, combineReducers} from '@reduxjs/toolkit';
import {setupListeners} from '@reduxjs/toolkit/query';
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  type PersistedState,
} from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import authReducer from '@/features/auth/authSlice';
import deliveryReducer from '@/features/delivery/deliverySlice';
import notificationsReducer from '@/features/notifications/notificationsSlice';
import riderReducer from '@/features/rider/riderSlice';
import jobReducer from '@/features/job/jobSlice';
import hubReducer from '@/features/job/hubSlice';
import tripReducer from '@/features/trip/tripSlice';
import {api} from '@/features/api/apiSlice';
import {setupApiClient} from '@/services/apiClient';
import {logout} from '@/features/auth/authSlice';

const persistConfig = {
  key: 'root',
  storage: AsyncStorage,
  version: 2,
  whitelist: ['auth', 'notifications', 'rider', 'delivery', 'trip', 'job'],
  migrate: (state: PersistedState) => {
    if (!state || typeof state !== 'object') {
      return Promise.resolve(state);
    }
    const next = state as PersistedState & {
      job?: {
        active: unknown;
        history: unknown;
        assignedJobId?: string | null;
        assignmentNotice?: {jobId: string} | null;
      };
    };
    const job = next.job ?? {active: null, history: []};
    return Promise.resolve({
      ...next,
      job: {
        ...job,
        assignedJobId: job.assignedJobId ?? null,
        assignmentNotice: job.assignmentNotice ?? null,
      },
    });
  },
};

const rootReducer = combineReducers({
  auth: authReducer,
  delivery: deliveryReducer,
  notifications: notificationsReducer,
  rider: riderReducer,
  trip: tripReducer,
  job: jobReducer,
  hub: hubReducer,
  [api.reducerPath]: api.reducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }).concat(api.middleware),
});

export const persistor = persistStore(store);

setupListeners(store.dispatch);

setupApiClient(
  () => store.getState(),
  () => store.dispatch(logout()),
);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
