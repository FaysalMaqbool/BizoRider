import * as TaskManager from 'expo-task-manager';
import type {LocationObject} from 'expo-location';
import {TRIP_LOCATION_TASK} from '@/features/trip/tripConstants';
import {recordJobSample} from '@/features/job/jobSlice';
import {recordGpsSample} from '@/features/trip/tripSlice';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';

TaskManager.defineTask(TRIP_LOCATION_TASK, async ({data, error}) => {
  if (error || !data) {
    return;
  }

  const locations = (data as {locations?: LocationObject[]}).locations;
  if (!locations?.length) {
    return;
  }

  // Lazy import avoids circular init: task must be defined before the store module loads.
  const {store} = require('@/store') as typeof import('@/store');
  const state = store.getState();
  const trackingJob = Boolean(state.job?.active);
  const trackingTrip = state.trip.status === 'tracking';
  if (
    !distanceTrackingEnabled(state.rider?.calculateDistance) ||
    (!trackingJob && !trackingTrip)
  ) {
    return;
  }

  for (const loc of locations) {
    const sample = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
      speed: loc.coords.speed,
      mocked: loc.mocked ?? null,
      timestamp: loc.timestamp || Date.now(),
    };
    if (trackingJob) {
      store.dispatch(recordJobSample(sample));
    }
    if (trackingTrip) {
      store.dispatch(recordGpsSample(sample));
    }
  }
});
