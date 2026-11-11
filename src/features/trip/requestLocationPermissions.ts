import {Alert, PermissionsAndroid, Platform} from 'react-native';
import * as Location from 'expo-location';
import i18n from '@/i18n';

let askedBackgroundThisSession = false;

async function requestNotificationPermission() {
  if (Platform.OS !== 'android' || Platform.Version < 33) {
    return;
  }
  try {
    await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  } catch {
    // Optional on some OEM builds.
  }
}

function promptAllowAllTheTime(): Promise<boolean> {
  return new Promise(resolve => {
    Alert.alert(
      i18n.t('locationAlwaysTitle'),
      i18n.t('locationAlwaysBody'),
      [
        {
          text: i18n.t('notNow'),
          style: 'cancel',
          onPress: () => resolve(false),
        },
        {
          text: i18n.t('continue'),
          onPress: () => resolve(true),
        },
      ],
      {cancelable: true, onDismiss: () => resolve(false)},
    );
  });
}

export async function ensureDeliveryLocationPermissions(): Promise<{
  foreground: boolean;
  background: boolean;
}> {
  const servicesOn = await Location.hasServicesEnabledAsync();
  if (!servicesOn) {
    try {
      await Location.enableNetworkProviderAsync();
    } catch {
      Alert.alert(i18n.t('locationOffTitle'), i18n.t('locationOffBody'));
      return {foreground: false, background: false};
    }
  }

  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== 'granted') {
    Alert.alert(i18n.t('locationDeniedTitle'), i18n.t('locationDeniedBody'));
    return {foreground: false, background: false};
  }

  await requestNotificationPermission();

  const existingBg = await Location.getBackgroundPermissionsAsync();
  if (existingBg.status === 'granted') {
    return {foreground: true, background: true};
  }

  // Android hides "Allow all the time" if background is requested with
  // foreground in the same prompt. Ask only after while-in-use is granted.
  if (!askedBackgroundThisSession) {
    askedBackgroundThisSession = true;
    const shouldAsk = await promptAllowAllTheTime();
    if (shouldAsk) {
      try {
        const background = await Location.requestBackgroundPermissionsAsync();
        return {foreground: true, background: background.status === 'granted'};
      } catch {
        return {foreground: true, background: false};
      }
    }
  }

  return {foreground: true, background: false};
}
