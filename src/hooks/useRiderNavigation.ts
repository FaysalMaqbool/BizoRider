import {useCallback, useMemo} from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RiderStackParamList} from '@/types/navigation';
import type {OrderListItem} from '@/types/api';
import {useAppSelector} from '@/store/hooks';

export function useRiderStackNavigation() {
  const navigation = useNavigation<NativeStackNavigationProp<RiderStackParamList>>();
  const activeJob = useAppSelector(s => s.job.active);
  const activeDelivery = useAppSelector(s => s.delivery.active);

  const stackNavigation = useMemo(
    () =>
      navigation.getParent<NativeStackNavigationProp<RiderStackParamList>>() ??
      navigation,
    [navigation],
  );

  const openOrder = useCallback(
    (item: OrderListItem) => {
      if (item.DeliveryStatus === 0 && activeJob) {
        stackNavigation.navigate('ActiveJob');
        return;
      }
      if (
        item.DeliveryStatus === 0 &&
        activeDelivery?.order.InvoiceNumber === item.InvoiceNumber
      ) {
        stackNavigation.navigate('ActiveDelivery', {orderDetail: item});
        return;
      }
      stackNavigation.navigate('OrderDetail', {orderDetail: item});
    },
    [stackNavigation, activeJob, activeDelivery?.order.InvoiceNumber],
  );

  const openNotifications = useCallback(() => {
    stackNavigation.navigate('Notifications');
  }, [stackNavigation]);

  const openSettings = useCallback(() => {
    stackNavigation.navigate('Settings');
  }, [stackNavigation]);

  return {
    navigation: stackNavigation,
    openOrder,
    openNotifications,
    openSettings,
  };
}
