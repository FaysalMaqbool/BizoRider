import {useEffect} from 'react';
import {AppState} from 'react-native';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {distanceTrackingEnabled} from '@/features/rider/riderSlice';
import {startTrip} from '@/features/trip/tripSlice';
import {
  startTripLocationUpdates,
  stopTripLocationUpdates,
} from '@/features/trip/tripTracking';

/** GPS from Start Delivery until Mark Delivered. Distance ticks every 5s. */
export function useDeliveryTripTracking() {
  const dispatch = useAppDispatch();
  const token = useAppSelector(s => s.auth.token);
  const activeDelivery = useAppSelector(s => s.delivery.active);
  const activeTrip = useAppSelector(s => s.trip.active);
  const jobActive = useAppSelector(s => Boolean(s.job.active));
  const trackDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );

  const invoiceNumber = activeDelivery?.order.InvoiceNumber;
  const step = activeDelivery?.step;
  const shouldTrack = Boolean(
    token &&
      invoiceNumber &&
      step &&
      step !== 'delivered',
  );

  useEffect(() => {
    if (jobActive || !trackDistance) {
      return;
    }

    if (!shouldTrack || !invoiceNumber) {
      void stopTripLocationUpdates();
      return;
    }

    if (activeTrip?.invoiceNumber !== invoiceNumber) {
      dispatch(startTrip({invoiceNumber}));
    }
    void startTripLocationUpdates();

    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') {
        void startTripLocationUpdates();
      }
    });

    return () => {
      sub.remove();
    };
  }, [shouldTrack, invoiceNumber, activeTrip?.invoiceNumber, jobActive, trackDistance, dispatch]);

  useEffect(() => {
    if (!token) {
      void stopTripLocationUpdates();
    }
  }, [token]);
}
