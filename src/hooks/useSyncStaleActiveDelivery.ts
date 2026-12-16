import {useEffect} from 'react';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {clearDelivery} from '@/features/delivery/deliverySlice';
import {completeCurrentStop} from '@/features/job/jobSlice';
import {discardActiveTrip} from '@/features/trip/tripSlice';
import {stopTripLocationUpdates} from '@/features/trip/tripTracking';
import {useGetResOrdersQuery} from '@/features/api/apiSlice';
import {isOpenStatus} from '@/utils/deliveryStatus';

/**
 * Clears a persisted Active Delivery when the server already shows that
 * invoice as completed or cancelled (stale Redux / AsyncStorage).
 */
export function useSyncStaleActiveDelivery() {
  const dispatch = useAppDispatch();
  const token = useAppSelector(s => s.auth.token);
  const cultureCode = useAppSelector(s => s.auth.cultureCode);
  const riderCode = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const activeDelivery = useAppSelector(s => s.delivery.active);
  const tripActive = useAppSelector(s => s.trip.active);
  const job = useAppSelector(s => s.job.active);
  const currentInvoice = job?.stops.find(stop => stop.status === 'active')
    ?.invoiceNumber;

  const {data} = useGetResOrdersQuery(
    {token: token ?? '', riderCode, cultureCode},
    {skip: !token || !riderCode || (!activeDelivery && !job)},
  );

  useEffect(() => {
    if (job && currentInvoice && data?.orders?.length) {
      const current = data.orders.find(order => order.InvoiceNumber === currentInvoice);
      if (current && !isOpenStatus(current.DeliveryStatus)) {
        dispatch(completeCurrentStop({invoiceNumber: currentInvoice}));
      }
    }
  }, [job, currentInvoice, data?.orders, dispatch]);

  useEffect(() => {
    if (!activeDelivery || !data?.orders?.length) {
      return;
    }

    const invoice = activeDelivery.order.InvoiceNumber;
    const match = data.orders.find(o => o.InvoiceNumber === invoice);
    if (!match || isOpenStatus(match.DeliveryStatus)) {
      return;
    }

    dispatch(clearDelivery());
    if (job) {
      return;
    }
    if (tripActive?.invoiceNumber === invoice) {
      dispatch(discardActiveTrip());
      void stopTripLocationUpdates();
    }
  }, [activeDelivery, data?.orders, tripActive?.invoiceNumber, job, dispatch]);
}
