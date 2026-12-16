import {AppState, NativeModules, Platform} from 'react-native';

type ExpoNotifications = typeof import('expo-notifications');
type NotificationSubscription = {remove: () => void};
type NotificationRequest = import('expo-notifications').NotificationRequest;

/**
 * Android channel for "new job" pushes. The server must send
 * `android.notification.channel_id = "jobs"` (it is also the FCM default channel).
 */
export const JOB_CHANNEL_ID = 'jobs';
/** `data.type` the server sends with a new-job push. */
export const JOB_ASSIGNED_PUSH_TYPE = 'RiderJobAssigned';

/**
 * Push data can arrive in `content.data` or, for an FCM message shown by
 * Android while the app was closed, only on the trigger's `remoteMessage`.
 */
function pushData(request: NotificationRequest): Record<string, unknown> {
  const content = (request.content.data ?? {}) as Record<string, unknown>;
  const trigger = request.trigger as {remoteMessage?: {data?: Record<string, unknown>}} | null;
  return {...(trigger?.remoteMessage?.data ?? {}), ...content};
}

/** Job id when this notification is a new-job push, otherwise null. */
export function jobIdFromPush(request: NotificationRequest): string | null {
  const data = pushData(request);
  const type = data.type ?? data.Type;
  const jobId = data.jobId ?? data.JobId ?? data.riderJobId ?? data.RiderJobId;
  if (type !== JOB_ASSIGNED_PUSH_TYPE || jobId == null) {
    return null;
  }
  const id = String(jobId).trim();
  return id || null;
}

let notificationsModule: ExpoNotifications | null | undefined;
let initAttempted = false;
let nativeAvailable = false;

function hasNotificationsNativeModule(): boolean {
  // Expo modules register on globalThis.expo.modules, not on NativeModules.
  const expoModules = (globalThis as {expo?: {modules?: Record<string, unknown>}}).expo
    ?.modules;
  const modules = {...(NativeModules as Record<string, unknown>), ...expoModules};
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
      // Runs only while the app is open. A new-job push then shows the in-app
      // "New job" alert instead of a banner, so the rider is not told twice.
      handleNotification: async notification => {
        // Also runs while the app is alive in the background: only stay quiet when
        // the rider is looking at the app, or a backgrounded rider gets a silent push.
        const quiet =
          AppState.currentState === 'active' &&
          jobIdFromPush(notification.request) != null;
        return {
          shouldPlaySound: !quiet,
          shouldSetBadge: true,
          shouldShowBanner: !quiet,
          shouldShowList: true,
        };
      },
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
      await Notifications.setNotificationChannelAsync(JOB_CHANNEL_ID, {
        name: 'New jobs',
        description: 'Alerts when a new delivery job is assigned to you.',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 400, 200, 400],
        lightColor: '#E8651A',
        sound: 'default',
        enableVibrate: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }

    return true;
  } catch {
    nativeAvailable = false;
    return false;
  }
}

/**
 * Native push token: the FCM registration token on Android (APNs token on iOS).
 * The server sends to it directly through Firebase Cloud Messaging.
 * Null when google-services.json was not in the build or Play services is missing.
 */
export async function getDevicePushToken(): Promise<string | null> {
  const Notifications = loadNotificationsModule();
  if (!Notifications || !nativeAvailable) {
    return null;
  }

  try {
    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === 'string' && token.data ? token.data : null;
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
  /** A new-job push arrived while the app was open (`tapped` false) or was tapped. */
  onJobPush?: (jobId: string, tapped: boolean) => void;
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
    Notifications.addNotificationReceivedListener(notification => {
      const jobId = jobIdFromPush(notification.request);
      if (jobId) {
        callbacks.onJobPush?.(jobId, false);
      }
      callbacks.onNotificationReceived?.();
    }),
  );

  const handleResponse = (request: NotificationRequest) => {
    const jobId = jobIdFromPush(request);
    if (jobId) {
      callbacks.onJobPush?.(jobId, true);
      return;
    }
    const data = request.content.data as Record<string, unknown> | undefined;
    const orderId = data?.orderId;
    if (typeof orderId === 'string' && orderId.length > 0) {
      callbacks.onNotificationResponse?.(orderId);
    }
  };

  subscriptions.push(
    Notifications.addNotificationResponseReceivedListener(response => {
      handleResponse(response.notification.request);
    }),
  );

  // The tap that launched the app from a closed state.
  void Notifications.getLastNotificationResponseAsync().then(response => {
    if (!response) {
      return;
    }
    // Clear it so a later remount (e.g. after logging in again) does not replay it.
    Notifications.clearLastNotificationResponse?.();
    handleResponse(response.notification.request);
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
