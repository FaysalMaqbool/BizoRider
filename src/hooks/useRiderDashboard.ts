import {useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {useGetRiderDashboardQuery} from '@/features/api/apiSlice';
import {useAppSelector} from '@/store/hooks';

const DASHBOARD_POLL_INTERVAL_MS = 30_000;

/** Home screen summary from the server (Rider/GetDashboard). */
export function useRiderDashboard() {
  const token = useAppSelector(state => state.auth.token);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const isOnline = useAppSelector(state => state.rider.isOnline);
  const skip = !token || !riderCode;

  const {currentData, isFetching, refetch: refetchQuery} = useGetRiderDashboardQuery(
    {token: token ?? '', riderCode},
    {
      skip,
      refetchOnFocus: true,
      refetchOnReconnect: true,
      pollingInterval: isOnline ? DASHBOARD_POLL_INTERVAL_MS : 0,
    },
  );

  const refetch = useCallback(() => {
    if (!skip) {
      void refetchQuery();
    }
  }, [skip, refetchQuery]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  // Null until it loads, or when the server cannot provide it.
  return {dashboard: currentData ?? null, isFetching, refetch};
}
