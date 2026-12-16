import * as Location from 'expo-location';
import {GPS_POLL_MS, TRIP_LOCATION_TASK} from '@/features/trip/tripConstants';
import {recordJobSample} from '@/features/job/jobSlice';
import {recordGpsSample} from '@/features/trip/tripSlice';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {ensureDeliveryLocationPermissions} from '@/features/trip/requestLocationPermissions';
import type {LocationObject} from 'expo-location';

let watchSub: Location.LocationSubscription | null = null;
let starting = false;

function ingestLocation(loc: LocationObject) {
  const {store} = require('@/store') as typeof import('@/store');
  const state = store.getState();
  if (
    !distanceTrackingEnabled(state.rider.calculateDistance) ||
    (!state.job?.active && state.trip.status !== 'tracking')
  ) {
    return;
  }
  const sample = {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    accuracy: loc.coords.accuracy,
    speed: loc.coords.speed,
    mocked: loc.mocked ?? null,
    timestamp: loc.timestamp || Date.now(),
  };
  if (state.job?.active) {
    store.dispatch(recordJobSample(sample));
  }
  if (state.trip.status === 'tracking') {
    store.dispatch(recordGpsSample(sample));
  }
}

async function startForegroundWatchAndPoll() {
  if (!watchSub) {
    watchSub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: GPS_POLL_MS,
        distanceInterval: 20,
      },
      ingestLocation,
    );
  }
}

async function startBackgroundTask() {
  const already = await Location.hasStartedLocationUpdatesAsync(
    TRIP_LOCATION_TASK,
  ).catch(() => false);
  if (already) {
    return;
  }
  await Location.startLocationUpdatesAsync(TRIP_LOCATION_TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: GPS_POLL_MS,
    distanceInterval: 20,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Bizo',
      notificationBody: 'Tracking delivery distance',
    },
  });
}

export async function startTripLocationUpdates(): Promise<void> {
  const {store} = require('@/store') as typeof import('@/store');
  if (!distanceTrackingEnabled(store.getState().rider.calculateDistance)) {
    return;
  }
  if (starting) {
    return;
  }
  starting = true;
  try {
    const access = await ensureDeliveryLocationPermissions();
    if (!access.foreground) {
      return;
    }

    await startForegroundWatchAndPoll();

    if (access.background) {
      try {
        await startBackgroundTask();
      } catch {
        // Foreground 5s poll still measures while the app is open.
      }
    }
  } finally {
    starting = false;
  }
}

export async function stopTripLocationUpdates(): Promise<void> {
  watchSub?.remove();
  watchSub = null;

  const started = await Location.hasStartedLocationUpdatesAsync(
    TRIP_LOCATION_TASK,
  ).catch(() => false);
  if (started) {
    await Location.stopLocationUpdatesAsync(TRIP_LOCATION_TASK);
  }
}
