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
import {AppState} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import authReducer from '@/features/auth/authSlice';
import deliveryReducer from '@/features/delivery/deliverySlice';
import notificationsReducer from '@/features/notifications/notificationsSlice';
import riderReducer from '@/features/rider/riderSlice';
import jobReducer from '@/features/job/jobSlice';
import hubReducer from '@/features/job/hubSlice';
import tripReducer from '@/features/trip/tripSlice';
import outboxReducer from '@/features/outbox/outboxSlice';
import {api} from '@/features/api/apiSlice';
import {setupApiClient} from '@/services/apiClient';
import {logout} from '@/features/auth/authSlice';
import i18n, {deviceLanguage} from '@/i18n';
import {upgradeSavedStatuses} from '@/utils/deliveryStatus';

const persistConfig = {
  key: 'root',
  storage: AsyncStorage,
  version: 4,
  whitelist: ['auth', 'notifications', 'rider', 'delivery', 'trip', 'job', 'outbox'],
  migrate: (state: PersistedState) => {
    if (!state || typeof state !== 'object') {
      return Promise.resolve(state);
    }
    const savedVersion = state._persist?.version ?? -1;
    const next = (savedVersion < 4 ? upgradeSavedStatuses(state) : state) as PersistedState & {
      job?: {
        active: unknown;
        history: unknown;
        assignedJobId?: string | null;
        assignmentNotice?: {jobId: string} | null;
        verifiedOrders?: {jobId: string; codes: string[]} | null;
        plannedOrder?: {jobId: string; codes: string[]} | null;
      };
    };
    const job = next.job ?? {active: null, history: []};
    return Promise.resolve({
      ...next,
      job: {
        ...job,
        assignedJobId: job.assignedJobId ?? null,
        assignmentNotice: job.assignmentNotice ?? null,
        verifiedOrders: job.verifiedOrders ?? null,
        plannedOrder: job.plannedOrder ?? null,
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
  outbox: outboxReducer,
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

// RTK Query's default listeners use browser window events, which React Native
// does not have. Map them to the app coming to the foreground and the network
// coming back, so `refetchOnFocus` / `refetchOnReconnect` actually work.
setupListeners(store.dispatch, (dispatch, {onFocus, onFocusLost, onOnline, onOffline}) => {
  let appState = AppState.currentState;
  const appSub = AppState.addEventListener('change', next => {
    if (next === 'active' && appState !== 'active') {
      dispatch(onFocus());
    } else if (next !== 'active' && appState === 'active') {
      dispatch(onFocusLost());
    }
    appState = next;
  });

  let connected: boolean | null = null;
  let unsubscribeNet: (() => void) | undefined;
  try {
    unsubscribeNet = NetInfo.addEventListener(info => {
      const now = info.isConnected !== false;
      if (connected !== null && now !== connected) {
        dispatch(now ? onOnline() : onOffline());
      }
      connected = now;
    });
  } catch {
    // NetInfo unavailable (tests): focus refetching still works.
  }

  return () => {
    appSub.remove();
    unsubscribeNet?.();
  };
});

// Keep the UI language in step with the rider's choice (also after rehydrate).
store.subscribe(() => {
  const language = store.getState().auth.language ?? deviceLanguage();
  if (i18n.locale !== language) {
    i18n.locale = language;
  }
});

setupApiClient(
  () => store.getState(),
  () => store.dispatch(logout()),
);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
