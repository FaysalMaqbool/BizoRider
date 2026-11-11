import {Alert} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import i18n from '@/i18n';

const PICK_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ImagePicker.MediaTypeOptions.Images,
  quality: 0.7,
  allowsEditing: false,
};

function showPickerError(error: unknown): void {
  const message =
    error instanceof Error ? error.message : i18n.t('photoPickerFailed');
  Alert.alert(i18n.t('photoPickerUnavailable'), message);
}

export async function pickFromCamera(): Promise<string | null> {
  try {
    const {status} = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(i18n.t('cameraDeniedTitle'), i18n.t('cameraDeniedBody'));
      return null;
    }

    const result = await ImagePicker.launchCameraAsync(PICK_OPTIONS);
    if (!result.canceled && result.assets[0]?.uri) {
      return result.assets[0].uri;
    }
  } catch (error) {
    showPickerError(error);
  }
  return null;
}

export async function pickFromGallery(): Promise<string | null> {
  try {
    const {status} = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(i18n.t('galleryDeniedTitle'), i18n.t('galleryDeniedBody'));
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync(PICK_OPTIONS);
    if (!result.canceled && result.assets[0]?.uri) {
      return result.assets[0].uri;
    }
  } catch (error) {
    showPickerError(error);
  }
  return null;
}
