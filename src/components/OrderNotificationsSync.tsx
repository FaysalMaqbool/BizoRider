import React, {useEffect} from 'react';
import {useRiderOrders} from '@/hooks/useRiderOrders';
import {useOrderNotifications} from '@/hooks/useOrderNotifications';
import {usePushTokenRegistration} from '@/hooks/usePushTokenRegistration';
import NewOrderAlert from '@/components/NewOrderAlert';
import {setupNotificationListeners} from '@/utils/notifications';
import {
  handleJobPushReceived,
  navigateToOrderFromNotification,
  openJobFromPush,
} from '@/navigation/navigationRef';

/** Runs new-order detection once for all rider tabs (avoids duplicate effects). */
const OrderNotificationsSync: React.FC = () => {
  const {orders, refetch} = useRiderOrders();
  useOrderNotifications(orders);
  usePushTokenRegistration();

  useEffect(() => {
    return setupNotificationListeners({
      onNotificationReceived: () => {
        void refetch();
      },
      onNotificationResponse: orderId => {
        void navigateToOrderFromNotification(orderId);
      },
      onJobPush: (jobId, tapped) => {
        if (tapped) {
          openJobFromPush(jobId);
        } else {
          handleJobPushReceived(jobId);
        }
      },
    });
  }, [refetch]);

  return <NewOrderAlert />;
};

export default OrderNotificationsSync;
