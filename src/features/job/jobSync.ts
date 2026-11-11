import {api} from '@/features/api/apiSlice';
import {markTrackingSynced, setServerJobId} from '@/features/job/jobSlice';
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
  if (active.serverJobId) {
    return active.serverJobId;
  }
  if (job.assignedJobId) {
    store.dispatch(setServerJobId(job.assignedJobId));
    return job.assignedJobId;
  }
  return null;
}

export async function flushTrackingPoints(): Promise<void> {
  const riderJobId = await ensureServerJob();
  if (!riderJobId) {
    return;
  }

  const store = getStore();
  const {job, auth} = store.getState();
  const active = job.active;
  const token = auth.token;
  const riderId = auth.user?.RiderCode ?? '';
  if (!active || !token || active.serverJobId !== riderJobId) {
    return;
  }

  const syncedThrough = active.lastSyncedAt ?? 0;
  const pending = active.points.filter(point => point.timestamp > syncedThrough);
  if (pending.length === 0) {
    return;
  }

  let previous = [...active.points]
    .reverse()
    .find(point => point.timestamp <= syncedThrough);
  let lastOk = syncedThrough;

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
    } catch {
      break;
    }
  }

  if (lastOk > syncedThrough) {
    store.dispatch(markTrackingSynced(lastOk));
  }
}

export async function completeServerJob(input: {
  endedAt: string;
  fuelAmount: number | null;
  ratePerKm: number | null;
}): Promise<void> {
  await flushTrackingPoints();
  const store = getStore();
  const {job, auth} = store.getState();
  const active = job.active;
  const token = auth.token;
  const riderId = auth.user?.RiderCode ?? '';
  const riderJobId = active?.serverJobId || job.assignedJobId || (await ensureServerJob());
  if (!riderJobId || !token || !riderId || !active) {
    console.log('[riderJobs] CompleteJob skipped', {
      riderJobId: riderJobId ?? null,
      hasToken: Boolean(token),
      riderId,
    });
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
    console.log(
      '[riderJobs] CompleteJob failed',
      error instanceof Error ? error.message : error,
    );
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
