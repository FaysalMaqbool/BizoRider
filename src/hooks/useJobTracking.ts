import {useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useGetRiderVehicleRateQuery} from '@/features/api/apiSlice';
import {completeJob} from '@/features/job/jobSlice';
import {isInsidePremises} from '@/features/job/jobLogic';
import {completeServerJob, queueJobSync, runJobSync} from '@/features/job/jobSync';
import {isRetriable} from '@/features/outbox/outboxSync';
import {
  startTripLocationUpdates,
  stopTripLocationUpdates,
} from '@/features/trip/tripTracking';
import {archiveJobTrip} from '@/features/trip/tripSlice';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {computeFuelAmount} from '@/utils/tripDistance';

/** Wait before trying to complete a job on the server again after a failure. */
export const COMPLETE_RETRY_MS = 30_000;

/**
 * Records the whole job route and finishes the job when every order is done
 * and the latest GPS point is inside the shop premises (or the rider asked to
 * finish it). The job stays on the phone until the server has accepted it.
 */
export function useJobTracking() {
  const dispatch = useAppDispatch();
  const token = useAppSelector(s => s.auth.token);
  const riderCode = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const active = useAppSelector(s => s.job.active);
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const tripStatus = useAppSelector(s => s.trip.status);
  const finishing = useRef(false);
  const wasActive = useRef(false);
  /** When the rider got back, kept across retries so the server gets the real time. */
  const arrivedAt = useRef<string | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const activeIdRef = useRef(active?.id);
  activeIdRef.current = active?.id;

  const {data: vehicleRate} = useGetRiderVehicleRateQuery(
    {token: token ?? '', riderCode},
    {skip: !token || !riderCode || !active},
  );

  useEffect(() => {
    if (!active || !trackDistance) {
      return;
    }

    wasActive.current = true;
    void startTripLocationUpdates();

    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') {
        void startTripLocationUpdates();
      }
    });

    return () => {
      sub.remove();
    };
  }, [active?.id, trackDistance]);

  useEffect(() => {
    if (!active?.id) {
      return;
    }
    queueJobSync();
  }, [active?.id, active?.serverJobId, active?.points.length, active?.phase]);

  useEffect(() => {
    if (active) {
      return;
    }
    if (!wasActive.current || tripStatus === 'tracking') {
      return;
    }
    wasActive.current = false;
    void stopTripLocationUpdates();
  }, [active?.id, tripStatus]);

  useEffect(() => {
    finishing.current = false;
    arrivedAt.current = null;
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
  }, [active?.id]);

  useEffect(
    () => () => {
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!active || active.phase !== 'returning' || finishing.current) {
      return;
    }
    if (
      trackDistance &&
      !active.finishRequested &&
      (!active.lastAccepted || !isInsidePremises(active.lastAccepted, active.shop))
    ) {
      return;
    }

    finishing.current = true;
    arrivedAt.current = arrivedAt.current ?? new Date().toISOString();
    const endedAt = arrivedAt.current;
    const jobId = active.id;
    const billedKm = active.billedMeters / 1000;
    const rate = vehicleRate?.ratePerKm ?? null;
    const fuelAmount = computeFuelAmount(billedKm, rate);
    const completion = {
      endedAt,
      autoCompleted: !active.finishRequested,
      fuelAmount,
      ratePerKm: rate,
      currency: vehicleRate?.currency ?? null,
      truckCode: vehicleRate?.truckCode ?? null,
    };
    const archived = {
      invoiceNumber: active.id,
      startedAt: active.startedAt,
      endedAt,
      billedMeters: active.billedMeters,
      rawMeters: active.rawMeters,
      sampleCount: active.sampleCount,
      fuelAmount,
      ratePerKm: rate,
      truckCode: vehicleRate?.truckCode ?? null,
      currency: vehicleRate?.currency ?? null,
    };

    const finishLocally = () => {
      dispatch(completeJob(completion));
      if (trackDistance) {
        dispatch(archiveJobTrip(archived));
      }
    };

    runJobSync(() => completeServerJob({endedAt, fuelAmount, ratePerKm: rate})).then(
      finishLocally,
      (error: unknown) => {
        if (!isRetriable(error)) {
          // The server refused it outright (for example it is already
          // closed); retrying cannot help, so stop holding the rider here.
          finishLocally();
          return;
        }
        // Offline, server error or signed out: keep the job (and its unsent
        // route) and try again shortly.
        retryTimer.current = setTimeout(() => {
          retryTimer.current = null;
          if (arrivedAt.current && jobId === activeIdRef.current) {
            finishing.current = false;
            setRetryTick(tick => tick + 1);
          }
        }, COMPLETE_RETRY_MS);
      },
    );
  }, [active, dispatch, trackDistance, vehicleRate, retryTick]);
}
