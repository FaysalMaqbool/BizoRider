import {Alert, NativeModules} from 'react-native';

type ExpoClipboard = typeof import('expo-clipboard');

let clipboardModule: ExpoClipboard | null | undefined;
let initAttempted = false;

function hasClipboardNativeModule(): boolean {
  const modules = NativeModules as Record<string, unknown>;
  return Boolean(modules.ExpoClipboard);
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
    Alert.alert('Copy unavailable', 'Rebuild the app to enable copy to clipboard.');
    return false;
  }

  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
