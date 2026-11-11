import {useEffect, useRef} from 'react';
import {AppState} from 'react-native';
import {useGetRiderVehicleRateQuery} from '@/features/api/apiSlice';
import {completeJob} from '@/features/job/jobSlice';
import {isInsidePremises} from '@/features/job/jobLogic';
import {completeServerJob, queueJobSync, runJobSync} from '@/features/job/jobSync';
import {
  startTripLocationUpdates,
  stopTripLocationUpdates,
} from '@/features/trip/tripTracking';
import {archiveJobTrip} from '@/features/trip/tripSlice';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {computeFuelAmount} from '@/utils/tripDistance';

/**
 * Records the whole job route and finishes the job when every order is done
 * and the latest GPS point is inside the shop premises.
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
  }, [active?.id]);

  useEffect(() => {
    if (!active || active.phase !== 'returning' || finishing.current) {
      return;
    }
    if (trackDistance && (!active.lastAccepted || !isInsidePremises(active.lastAccepted, active.shop))) {
      return;
    }

    finishing.current = true;
    const endedAt = new Date().toISOString();
    const billedKm = active.billedMeters / 1000;
    const rate = vehicleRate?.ratePerKm ?? null;
    const fuelAmount = computeFuelAmount(billedKm, rate);
    const completion = {
      endedAt,
      autoCompleted: true,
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

    void runJobSync(() => completeServerJob({endedAt, fuelAmount, ratePerKm: rate})).finally(
      () => {
        dispatch(completeJob(completion));
        if (trackDistance) {
          dispatch(archiveJobTrip(archived));
        }
      },
    );
  }, [active, dispatch, trackDistance, vehicleRate]);
}
