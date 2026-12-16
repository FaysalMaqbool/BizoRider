import {api} from '@/features/api/apiSlice';
import {isRetriable} from '@/features/outbox/outboxSync';
import {markTrackingSynced} from '@/features/job/jobSlice';
import type {RiderTrackingPayload} from '@/types/api';
import {haversineDistanceKm} from '@/utils/openMaps';
import type {TripPoint} from '@/utils/tripDistance';

type AppStore = typeof import('@/store').store;

function getStore(): AppStore {
  const {store} = require('@/store') as typeof import('@/store');
  return store;
}

async function unwrap<T>(request: {unwrap: () => Promise<T>; unsubscribe?: () => void}) {
  try {
    return await request.unwrap();
  } finally {
    request.unsubscribe?.();
  }
}

function trackingJobId(riderJobId: string): string | number {
  return /^\d+$/.test(riderJobId) ? Number(riderJobId) : riderJobId;
}

function trackingBody(
  riderId: string,
  riderJobId: string,
  point: TripPoint,
  previous: TripPoint | undefined,
): RiderTrackingPayload {
  const distanceKm = previous
    ? haversineDistanceKm(
        previous.latitude,
        previous.longitude,
        point.latitude,
        point.longitude,
      )
    : 0;
  return {
    TrackingId: 0,
    RiderJobId: trackingJobId(riderJobId),
    RiderId: riderId,
    Latitude: String(point.latitude),
    Longitude: String(point.longitude),
    RecordedOn: new Date(point.timestamp).toISOString(),
    Speed: point.speed ?? null,
    Accuracy: point.accuracy ?? null,
    DistanceFromPrevious: distanceKm,
    IsInserting: true,
  };
}

export async function ensureServerJob(): Promise<string | null> {
  const store = getStore();
  const {job, auth} = store.getState();
  const active = job.active;
  const token = auth.token;
  const riderId = auth.user?.RiderCode ?? '';
  if (!active || !token || !riderId) {
    return null;
  }
  // Only the id the job was started with. `assignedJobId` may already be a
  // newer assignment, so it is never borrowed for the running job.
  return active.serverJobId || null;
}

/**
 * Upload route points the server has not seen yet. Resolves true when nothing
 * is left to send, false when some points are still waiting (offline, server
 * error, or no login token).
 */
export async function flushTrackingPoints(): Promise<boolean> {
  const riderJobId = await ensureServerJob();
  const before = getStore().getState();
  if (!riderJobId) {
    // A job without a server id has nowhere to upload to; only a missing
    // login means the points are still waiting.
    return !before.job.active || Boolean(before.auth.token);
  }

  const store = getStore();
  const {job, auth} = store.getState();
  const active = job.active;
  const token = auth.token;
  const riderId = auth.user?.RiderCode ?? '';
  if (!active || active.serverJobId !== riderJobId) {
    return true;
  }
  const syncedThrough = active.lastSyncedAt ?? 0;
  const pending = active.points.filter(point => point.timestamp > syncedThrough);
  if (pending.length === 0) {
    return true;
  }
  if (!token) {
    return false;
  }

  let previous = [...active.points]
    .reverse()
    .find(point => point.timestamp <= syncedThrough);
  let lastOk = syncedThrough;
  let allSent = true;

  for (const point of pending) {
    try {
      await unwrap(
        store.dispatch(
          api.endpoints.saveRiderTracking.initiate({
            token,
            body: trackingBody(riderId, riderJobId, point, previous),
          }),
        ),
      );
      lastOk = point.timestamp;
      previous = point;
    } catch (error) {
      if (isRetriable(error)) {
        allSent = false;
        break;
      }
      // The server refused this point outright; retrying it would block the
      // rest of the route (and job completion) forever, so move past it.
      lastOk = point.timestamp;
    }
  }

  if (lastOk > syncedThrough) {
    store.dispatch(markTrackingSynced(lastOk));
  }
  return allSent;
}

export async function completeServerJob(input: {
  endedAt: string;
  fuelAmount: number | null;
  ratePerKm: number | null;
}): Promise<void> {
  if (!(await flushTrackingPoints())) {
    // Completing now would close the job on the server without its full route.
    throw new Error('Route points are still waiting to upload');
  }
  const store = getStore();
  const {job, auth} = store.getState();
  const active = job.active;
  const token = auth.token;
  const riderId = auth.user?.RiderCode ?? '';
  if (!active) {
    return;
  }
  if (!token || !riderId) {
    // Signed out: keep the job so it completes on the server after sign-in.
    throw new Error('Not signed in');
  }
  const riderJobId = active.serverJobId;
  if (!riderJobId) {
    // Never registered on the server, so there is nothing to complete there.
    return;
  }

  const end = active.lastAccepted;

  try {
    await unwrap(
      store.dispatch(
        api.endpoints.completeRiderJob.initiate({
          token,
          riderJobId,
          endLatitude: end ? String(end.latitude) : String(active.shop.latitude),
          endLongitude: end ? String(end.longitude) : String(active.shop.longitude),
          completionTime: input.endedAt,
        }),
      ),
    );
  } catch (error) {
    throw error;
  }
}

let chain: Promise<void> = Promise.resolve();

export function runJobSync(task: () => Promise<void>): Promise<void> {
  const run = chain.then(task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function queueJobSync(): void {
  void runJobSync(async () => {
    await ensureServerJob();
    await flushTrackingPoints();
  });
}
