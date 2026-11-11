import {useCallback, useEffect, useRef, useState} from 'react';
import * as Location from 'expo-location';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setLocation, clearLocation} from '@/features/rider/riderSlice';

interface UseRiderLocationOptions {
  watch?: boolean;
  enabled?: boolean;
}

export function useRiderLocation(options: UseRiderLocationOptions = {}) {
  const {watch = false, enabled = true} = options;
  const dispatch = useAppDispatch();
  const stored = useAppSelector(state => state.rider.location);
  const isOnline = useAppSelector(state => state.rider.isOnline);
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchRef = useRef<Location.LocationSubscription | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled || !isOnline) return null;

    try {
      const {status} = await Location.requestForegroundPermissionsAsync();
      setPermissionGranted(status === 'granted');
      if (status !== 'granted') {
        setError('Location permission denied');
        return null;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const loc = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        updatedAt: new Date().toISOString(),
      };
      dispatch(setLocation(loc));
      setError(null);
      return loc;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Location unavailable');
      return null;
    }
  }, [dispatch, enabled, isOnline]);

  useEffect(() => {
    if (!enabled || !isOnline) {
      watchRef.current?.remove();
      watchRef.current = null;
      return;
    }

    refresh();

    if (watch) {
      Location.requestForegroundPermissionsAsync().then(({status}) => {
        if (status !== 'granted') return;
        Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 30000,
            distanceInterval: 50,
          },
          pos => {
            dispatch(
              setLocation({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                updatedAt: new Date().toISOString(),
              }),
            );
          },
        ).then(sub => {
          watchRef.current = sub;
        });
      });
    }

    return () => {
      watchRef.current?.remove();
      watchRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, enabled, isOnline, watch]);

  useEffect(() => {
    if (!isOnline) {
      dispatch(clearLocation());
    }
  }, [dispatch, isOnline]);

  return {
    location: stored,
    permissionGranted,
    error,
    refresh,
  };
}
