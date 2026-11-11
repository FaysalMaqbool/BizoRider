import {NativeModules, Platform} from 'react-native';
import Constants from 'expo-constants';

type ExpoNotifications = typeof import('expo-notifications');
type NotificationSubscription = {remove: () => void};

let notificationsModule: ExpoNotifications | null | undefined;
let initAttempted = false;
let nativeAvailable = false;

function hasNotificationsNativeModule(): boolean {
  const modules = NativeModules as Record<string, unknown>;
  return Boolean(
    modules.ExpoPushTokenManager ||
      modules.ExpoNotifications ||
      modules.ExpoNotificationScheduler,
  );
}

function loadNotificationsModule(): ExpoNotifications | null {
  if (initAttempted) {
    return notificationsModule ?? null;
  }

  initAttempted = true;

  if (!hasNotificationsNativeModule()) {
    notificationsModule = null;
    nativeAvailable = false;
    return null;
  }

  try {
    // Lazy require avoids crashing when the dev client was built without expo-notifications.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    notificationsModule = require('expo-notifications') as ExpoNotifications;
    nativeAvailable = true;
    return notificationsModule;
  } catch {
    notificationsModule = null;
    nativeAvailable = false;
    return null;
  }
}

function getEasProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

export function isPushNotificationsAvailable(): boolean {
  return loadNotificationsModule() != null;
}

export async function initPushNotifications(): Promise<boolean> {
  const Notifications = loadNotificationsModule();
  if (!Notifications) {
    return false;
  }

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    const existing = await Notifications.getPermissionsAsync();
    const granted =
      (existing as {status?: string; granted?: boolean}).status === 'granted' ||
      (existing as {granted?: boolean}).granted === true;

    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      const nowGranted =
        (requested as {status?: string; granted?: boolean}).status ===
          'granted' ||
        (requested as {granted?: boolean}).granted === true;
      if (!nowGranted) {
        return false;
      }
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Order updates',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E8651A',
        sound: 'default',
        enableVibrate: true,
      });
    }

    return true;
  } catch {
    nativeAvailable = false;
    return false;
  }
}

export async function getExpoPushToken(): Promise<string | null> {
  const Notifications = loadNotificationsModule();
  if (!Notifications || !nativeAvailable) {
    return null;
  }

  const projectId = getEasProjectId();
  if (!projectId) {
    return null;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({projectId});
    return token.data;
  } catch {
    return null;
  }
}

export async function scheduleLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>,
): Promise<void> {
  const Notifications = loadNotificationsModule();
  if (!Notifications || !nativeAvailable) {
    return;
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: 'default',
        ...(Platform.OS === 'android' ? {channelId: 'orders'} : {}),
      },
      trigger: null,
    });
  } catch {
    return;
  }
}

export type NotificationListenerCallbacks = {
  onNotificationReceived?: () => void;
  onNotificationResponse?: (orderId: string) => void;
};

export function setupNotificationListeners(
  callbacks: NotificationListenerCallbacks,
): () => void {
  const Notifications = loadNotificationsModule();
  if (!Notifications || !nativeAvailable) {
    return () => {};
  }

  const subscriptions: NotificationSubscription[] = [];

  subscriptions.push(
    Notifications.addNotificationReceivedListener(() => {
      callbacks.onNotificationReceived?.();
    }),
  );

  subscriptions.push(
    Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content
        .data as Record<string, unknown> | undefined;
      const orderId = data?.orderId;
      if (typeof orderId === 'string' && orderId.length > 0) {
        callbacks.onNotificationResponse?.(orderId);
      }
    }),
  );

  void Notifications.getLastNotificationResponseAsync().then(response => {
    if (!response) {
      return;
    }
    const data = response.notification.request.content
      .data as Record<string, unknown> | undefined;
    const orderId = data?.orderId;
    if (typeof orderId === 'string' && orderId.length > 0) {
      callbacks.onNotificationResponse?.(orderId);
    }
  });

  return () => {
    subscriptions.forEach(subscription => subscription.remove());
  };
}

export function addPushTokenListener(
  listener: (token: string) => void,
): () => void {
  const Notifications = loadNotificationsModule();
  if (!Notifications || !nativeAvailable) {
    return () => {};
  }

  const subscription = Notifications.addPushTokenListener(event => {
    listener(event.data);
  });

  return () => subscription.remove();
}
