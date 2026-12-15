import React, {useState} from 'react';
import {View, StyleSheet, Switch} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import * as Application from 'expo-application';
import type {RiderStackParamList} from '@/types/navigation';
import ScreenHeader from '@/components/ScreenHeader';
import ListRow from '@/components/ListRow';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {setLanguage} from '@/features/auth/authSlice';
import {
  distanceTrackingEnabled,
  setCalculateDistance,
} from '@/features/rider/riderSlice';
import {ensureDeliveryLocationPermissions} from '@/features/trip/requestLocationPermissions';
import {
  startTripLocationUpdates,
  stopTripLocationUpdates,
} from '@/features/trip/tripTracking';
import {BottomSheet} from '@/components/ui';
import i18n, {deviceLanguage, type AppLanguage} from '@/i18n';
import {brand, semantic, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

type Nav = NativeStackNavigationProp<RiderStackParamList>;

// Each language is shown in its own script so riders can find it either way.
const LANGUAGE_OPTIONS = [
  {id: 'en', label: 'English'},
  {id: 'ur', label: 'اردو (Urdu)'},
];

const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const domainUrl = useAppSelector(s => s.auth.domainUrl);
  const language = useAppSelector(s => s.auth.language) ?? deviceLanguage();
  const calculateDistance = useAppSelector(s =>
    distanceTrackingEnabled(s.rider.calculateDistance),
  );
  const jobActive = useAppSelector(s => Boolean(s.job.active));
  const [savingDistance, setSavingDistance] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  const chooseLanguage = (next: string) => {
    setLanguageOpen(false);
    if (next !== 'en' && next !== 'ur') {
      return;
    }
    i18n.locale = next;
    dispatch(setLanguage(next as AppLanguage));
  };

  // Read from the installed app, so it always matches the APK.
  const version = Application.nativeApplicationVersion ?? '—';
  const build = Application.nativeBuildVersion;
  const appVersion = build ? `${version} (${build})` : version;

  const toggleDistance = async (next: boolean) => {
    if (savingDistance) {
      return;
    }
    setSavingDistance(true);
    try {
      if (!next) {
        dispatch(setCalculateDistance(false));
        await stopTripLocationUpdates();
        return;
      }
      const access = await ensureDeliveryLocationPermissions();
      if (!access.foreground) {
        dispatch(setCalculateDistance(false));
        return;
      }
      dispatch(setCalculateDistance(true));
      if (jobActive) {
        await startTripLocationUpdates();
      }
    } finally {
      setSavingDistance(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={i18n.t('settings')}
        showBack
        onBack={() => navigation.goBack()}
      />

      <View style={styles.content}>
        <View style={styles.menuSection}>
          <ListRow
            label={i18n.t('calculateDistance')}
            subtitle={i18n.t('calculateDistanceHint')}
            subtitleLines={2}
            icon="navigation"
            showChevron={false}
            rightElement={
              <Switch
                value={calculateDistance}
                onValueChange={value => void toggleDistance(value)}
                disabled={savingDistance}
                trackColor={{false: brand.border, true: `${brand.orange}80`}}
                thumbColor={calculateDistance ? brand.orange : brand.textMuted}
              />
            }
          />
          <ListRow
            label={i18n.t('language')}
            subtitle={language === 'ur' ? 'اردو' : 'English'}
            icon="globe"
            onPress={() => setLanguageOpen(true)}
          />
          <ListRow
            label={i18n.t('domain')}
            subtitle={domainUrl || '—'}
            icon="link"
            iconColor={brand.text}
            iconBg={brand.surfaceMuted}
            showChevron={false}
          />
          <ListRow
            label={i18n.t('appVersion')}
            subtitle={appVersion}
            icon="info"
            iconColor={brand.text}
            iconBg={brand.surfaceMuted}
            showChevron={false}
          />
        </View>
      </View>
      <BottomSheet
        visible={languageOpen}
        title={i18n.t('language')}
        options={LANGUAGE_OPTIONS}
        selectedId={language}
        onSelect={chooseLanguage}
        onClose={() => setLanguageOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  content: {padding: size(20)},
  menuSection: {
    backgroundColor: brand.white,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
});

export default SettingsScreen;
