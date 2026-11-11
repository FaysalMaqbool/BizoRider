import {useEffect, useRef} from 'react';
import type {OrderListItem} from '@/types/api';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {
  addNotification,
  detectNewOrders,
  setLastKnownOrderIds,
  setPendingAlertOrder,
} from '@/features/notifications/notificationsSlice';
import {
  initPushNotifications,
  scheduleLocalNotification,
} from '@/utils/notifications';
import i18n from '@/i18n';

function idsKey(ids: string[]): string {
  return ids.join('\u0001');
}

export function useOrderNotifications(orders: OrderListItem[]) {
  const dispatch = useAppDispatch();
  const pushEnabled = useAppSelector(s => s.notifications.pushEnabled);
  const isOnline = useAppSelector(s => s.rider.isOnline);
  const persistedIds = useAppSelector(s => s.notifications.lastKnownOrderIds);
  const pushReady = useRef(false);
  const lastKnownRef = useRef<string[]>(persistedIds);
  const initialized = useRef(persistedIds.length > 0);

  const orderIdsKey = orders.length
    ? idsKey(orders.map(o => o.InvoiceNumber))
    : '';

  useEffect(() => {
    initPushNotifications().then(ok => {
      pushReady.current = ok;
    });
  }, []);

  useEffect(() => {
    if (!orderIdsKey) {
      return;
    }

    const ids = orderIdsKey.split('\u0001');

    if (!initialized.current) {
      lastKnownRef.current = ids;
      initialized.current = true;
      if (persistedIds.length === 0) {
        dispatch(setLastKnownOrderIds(ids));
      }
      return;
    }

    if (orderIdsKey === idsKey(lastKnownRef.current)) {
      return;
    }

    const newOrders = detectNewOrders(orders, lastKnownRef.current);

    if (newOrders.length > 0 && isOnline) {
      dispatch(setPendingAlertOrder(newOrders[0]));
    }

    newOrders.forEach(order => {
      dispatch(
        addNotification({
          orderId: order.InvoiceNumber,
          buyerName: order.BuyerName,
          message: i18n.t('newDeliveryAssigned', {
            invoice: order.InvoiceNumber,
          }),
        }),
      );

      if (pushEnabled && pushReady.current && isOnline) {
        void scheduleLocalNotification(
          i18n.t('newOrderAlertTitle'),
          i18n.t('newOrderAlertMessage', {
            invoice: order.InvoiceNumber,
            buyer: order.BuyerName,
          }),
          {orderId: order.InvoiceNumber},
        );
      }
    });

    lastKnownRef.current = ids;
    dispatch(setLastKnownOrderIds(ids));
    // orders is read from the render that produced orderIdsKey; do not add to deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderIdsKey, pushEnabled, isOnline, dispatch]);
}
