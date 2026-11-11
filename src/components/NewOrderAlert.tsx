import React, {useCallback} from 'react';
import CustomAlert from '@/components/CustomAlert';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setPendingAlertOrder} from '@/features/notifications/notificationsSlice';
import {useRiderStackNavigation} from '@/hooks/useRiderNavigation';
import i18n from '@/i18n';

const NewOrderAlert: React.FC = () => {
  const dispatch = useAppDispatch();
  const pendingOrder = useAppSelector(s => s.notifications.pendingAlertOrder);
  const {openOrder} = useRiderStackNavigation();

  const dismiss = useCallback(() => {
    dispatch(setPendingAlertOrder(null));
  }, [dispatch]);

  const startDelivery = useCallback(() => {
    if (pendingOrder) {
      openOrder(pendingOrder);
    }
    dispatch(setPendingAlertOrder(null));
  }, [dispatch, openOrder, pendingOrder]);

  if (!pendingOrder) {
    return null;
  }

  return (
    <CustomAlert
      displayAlert
      alertTitleText={i18n.t('newOrderAlertTitle')}
      alertMessageText={i18n.t('newOrderAlertMessage', {
        invoice: pendingOrder.InvoiceNumber,
        buyer: pendingOrder.BuyerName,
      })}
      displayPositiveButton
      positiveButtonText={i18n.t('startDelivery')}
      displayNegativeButton
      negativeButtonText={i18n.t('later')}
      onPressPositiveButton={startDelivery}
      onPressNegativeButton={dismiss}
    />
  );
};

export default NewOrderAlert;
