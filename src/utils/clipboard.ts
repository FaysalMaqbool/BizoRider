import {Alert} from 'react-native';
import {requireOptionalNativeModule} from 'expo';

type ExpoClipboard = typeof import('expo-clipboard');

let clipboardModule: ExpoClipboard | null | undefined;
let initAttempted = false;

function hasClipboardNativeModule(): boolean {
  // Expo modules are registered with the Expo runtime, not React Native's NativeModules.
  return requireOptionalNativeModule('ExpoClipboard') != null;
}

function loadClipboardModule(): ExpoClipboard | null {
  if (initAttempted) {
    return clipboardModule ?? null;
  }

  initAttempted = true;

  if (!hasClipboardNativeModule()) {
    clipboardModule = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    clipboardModule = require('expo-clipboard') as ExpoClipboard;
    return clipboardModule;
  } catch {
    clipboardModule = null;
    return null;
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  const Clipboard = loadClipboardModule();
  if (!Clipboard) {
    Alert.alert('Copy unavailable', 'Copy to clipboard is not available on this device.');
    return false;
  }

  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
