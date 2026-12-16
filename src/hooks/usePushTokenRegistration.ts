import {useEffect, useRef} from 'react';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setRegisteredPushToken} from '@/features/notifications/notificationsSlice';
import {
  registerPushToken,
} from '@/features/api/riderApiExtensions';
import {
  getDevicePushToken,
  initPushNotifications,
  addPushTokenListener,
} from '@/utils/notifications';

export function usePushTokenRegistration(): void {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const pushEnabled = useAppSelector(state => state.notifications.pushEnabled);
  const registeredPushToken = useAppSelector(
    state => state.notifications.registeredPushToken,
  );
  const registeringRef = useRef(false);

  useEffect(() => {
    if (!token || !riderCode || !pushEnabled) {
      return;
    }

    let removePushTokenListener = () => {};

    const registerIfNeeded = async (pushToken: string | null) => {
      if (!pushToken || pushToken === registeredPushToken || registeringRef.current) {
        return;
      }

      registeringRef.current = true;
      try {
        await registerPushToken(pushToken, riderCode, token);
        dispatch(setRegisteredPushToken(pushToken));
      } catch {
        // Push registration can be retried on the next launch.
      } finally {
        registeringRef.current = false;
      }
    };

    const setup = async () => {
      const ready = await initPushNotifications();
      if (!ready) {
        return;
      }

      const pushToken = await getDevicePushToken();
      await registerIfNeeded(pushToken);

      removePushTokenListener = addPushTokenListener(nextToken => {
        void registerIfNeeded(nextToken);
      });
    };

    void setup();

    return () => {
      removePushTokenListener();
    };
  }, [token, riderCode, pushEnabled, registeredPushToken, dispatch]);
}
