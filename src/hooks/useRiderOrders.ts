import {useMemo, useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useGetResOrdersQuery, useGetResRiderDashboardQuery} from '@/features/api/apiSlice';
import {useAppSelector} from '@/store/hooks';
import type {OrderListItem} from '@/types/api';
import {DeliveryStatus} from '@/utils/deliveryStatus';

const EMPTY_ORDERS: OrderListItem[] = [];

const ORDER_POLL_INTERVAL_MS = 30_000;

export function useRiderOrders() {
  const token = useAppSelector(state => state.auth.token);
  const user = useAppSelector(state => state.auth.user);
  const cultureCode = useAppSelector(state => state.auth.cultureCode);
  const isOnline = useAppSelector(state => state.rider.isOnline);
  const riderCode = user?.RiderCode ?? '';

  const queryArgs = useMemo(
    () => ({
      token: token ?? '',
      riderCode,
      cultureCode,
    }),
    [token, riderCode, cultureCode],
  );

  const restaurant = useGetResOrdersQuery(queryArgs, {
    skip: !token || !riderCode,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: isOnline ? ORDER_POLL_INTERVAL_MS : 0,
  });

  const dashboard = useGetResRiderDashboardQuery(
    {token: token ?? '', riderCode},
    {
      skip: !token || !riderCode,
      refetchOnMountOrArgChange: true,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: isOnline ? ORDER_POLL_INTERVAL_MS : 0,
    },
  );

  const refetch = useCallback(() => {
    if (token && riderCode) {
      void restaurant.refetch();
      void dashboard.refetch();
    }
  }, [token, riderCode, restaurant.refetch, dashboard.refetch]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const orders = restaurant.data?.orders ?? EMPTY_ORDERS;

  const countedPending = useMemo(
    () => orders.filter(o => o.DeliveryStatus === DeliveryStatus.Pending).length,
    [orders],
  );

  const countedCompleted = useMemo(
    () => orders.filter(o => o.DeliveryStatus === DeliveryStatus.Completed).length,
    [orders],
  );

  const pendingCount = dashboard.data?.pending ?? countedPending;
  const completedCount = dashboard.data?.completed ?? countedCompleted;

  return {
    ...restaurant,
    isLoading: restaurant.isLoading && orders.length === 0,
    isFetching: restaurant.isFetching,
    isError: restaurant.isError && orders.length === 0,
    refetch,
    orders,
    pendingCount,
    completedCount,
    riderCode,
    token,
    user,
    unauthorized: restaurant.data?.unauthorized ?? false,
  };
}
