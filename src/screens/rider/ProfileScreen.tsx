import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  Alert,
} from 'react-native';
import {TouchableOpacity} from 'react-native-gesture-handler';
import {useFocusEffect} from '@react-navigation/native';
import {Feather} from '@/components/icons';
import {CommonActions} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {pickFromCamera, pickFromGallery} from '@/utils/imagePicker';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {logout, setProfileImage} from '@/features/auth/authSlice';
import {stopTripLocationUpdates} from '@/features/trip/tripTracking';
import {useRiderOrders} from '@/hooks/useRiderOrders';
import {useRiderStackNavigation} from '@/hooks/useRiderNavigation';
import {useTabBarPadding} from '@/hooks/useTabBarInset';
import AppGradient from '@/components/AppGradient';
import PageHeader from '@/components/PageHeader';
import ListRow from '@/components/ListRow';
import {BottomSheet} from '@/components/ui';
import i18n from '@/i18n';
import {brand, typography, fontSize, semantic, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

const ProfileScreen: React.FC = () => {
  const {navigation, openNotifications, openSettings} = useRiderStackNavigation();
  const tabBarPadding = useTabBarPadding();
  const dispatch = useAppDispatch();
  const user = useAppSelector(state => state.auth.user);
  const profileImage = useAppSelector(state => state.auth.profileImage);
  const unreadCount = useAppSelector(
    s => s.notifications.items.filter(n => !n.read).length,
  );
  const [photoSheet, setPhotoSheet] = useState(false);

  const {orders, completedCount} = useRiderOrders();

  const memberSince = useMemo(() => {
    if (!orders.length) return '—';
    const dates = orders
      .map(o => new Date(o.InvoiceDate))
      .filter(d => !Number.isNaN(d.getTime()));
    if (!dates.length) return '—';
    const earliest = new Date(Math.min(...dates.map(d => d.getTime())));
    return earliest.toLocaleDateString(undefined, {month: 'short', year: 'numeric'});
  }, [orders]);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('MY_IMAGE').then(img => {
        if (img) dispatch(setProfileImage(img));
      });
    }, [dispatch]),
  );

  const savePhoto = async (uri: string) => {
    await AsyncStorage.setItem('MY_IMAGE', uri);
    dispatch(setProfileImage(uri));
    setPhotoSheet(false);
  };

  const pickCamera = async () => {
    const uri = await pickFromCamera();
    if (uri) {
      await savePhoto(uri);
    }
  };

  const pickGallery = async () => {
    const uri = await pickFromGallery();
    if (uri) {
      await savePhoto(uri);
    }
  };

  const hasActiveJob = useAppSelector(s => s.job.active != null);

  const doLogout = async () => {
    await stopTripLocationUpdates();
    await AsyncStorage.multiRemove(['MY_TOKEN', 'IS_ADMIN', 'MY_IMAGE']);
    dispatch(logout());
    navigation.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{name: 'Auth', params: {screen: 'login'}}],
      }),
    );
  };

  const handleLogout = () => {
    if (!hasActiveJob) {
      void doLogout();
      return;
    }
    Alert.alert(i18n.t('logoutWithJobTitle'), i18n.t('logoutWithJobBody'), [
      {text: i18n.t('cancel'), style: 'cancel'},
      {text: i18n.t('logout'), style: 'destructive', onPress: () => void doLogout()},
    ]);
  };

  return (
    <View style={styles.root}>
      <PageHeader title={i18n.t('tabProfile')} />

      <ScrollView
        contentContainerStyle={{paddingBottom: tabBarPadding}}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <AppGradient preset="heroSoft" style={styles.hero}>
          <View style={styles.avatarRing}>
            <Image
              style={styles.avatar}
              source={
                profileImage
                  ? {uri: profileImage}
                  : require('../../../assets/no_img.png')
              }
            />
            <TouchableOpacity
              style={styles.cameraBtn}
              onPress={() => setPhotoSheet(true)}>
              <Feather name="camera" size={14} color={brand.white} />
            </TouchableOpacity>
          </View>
          <Text style={styles.name}>{user?.TrueName ?? 'Rider'}</Text>
          <Text style={styles.phone}>{user?.PrimaryPhone}</Text>

          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <Text style={styles.chipValue}>{completedCount}</Text>
              <Text style={styles.chipLabel}>{i18n.t('deliveries')}</Text>
            </View>
            <View style={styles.chipDivider} />
            <View style={styles.chip}>
              <Text style={styles.chipValue}>{memberSince}</Text>
              <Text style={styles.chipLabel}>{i18n.t('memberSince')}</Text>
            </View>
          </View>
        </AppGradient>

        <View style={styles.menuSection}>
          <ListRow
            label={i18n.t('notifications')}
            icon="bell"
            onPress={openNotifications}
            rightElement={
              unreadCount > 0 ? (
                <View style={styles.menuBadge}>
                  <Text style={styles.menuBadgeText}>{unreadCount}</Text>
                </View>
              ) : (
                <Feather name="chevron-right" size={size(18)} color={brand.textMuted} />
              )
            }
          />
          <ListRow
            label={i18n.t('settings')}
            icon="settings"
            iconColor={brand.text}
            iconBg={brand.surfaceMuted}
            onPress={openSettings}
          />
          <ListRow
            label={i18n.t('logout')}
            icon="log-out"
            iconColor={brand.error}
            iconBg={`${brand.error}14`}
            destructive
            onPress={handleLogout}
          />
        </View>
      </ScrollView>

      <BottomSheet
        visible={photoSheet}
        title={i18n.t('updatePhoto')}
        options={[
          {id: 'camera', label: i18n.t('cam'), icon: 'camera'},
          {id: 'gallery', label: i18n.t('gal'), icon: 'image'},
        ]}
        onSelect={id => (id === 'camera' ? pickCamera() : pickGallery())}
        onClose={() => setPhotoSheet(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: semantic.background},
  hero: {
    alignItems: 'center',
    paddingTop: size(8),
    paddingBottom: size(28),
    marginHorizontal: size(20),
    marginTop: size(8),
    borderRadius: radii.xl,
    overflow: 'hidden',
  },
  avatarRing: {
    width: size(96),
    height: size(96),
    borderRadius: size(48),
    borderWidth: 3,
    borderColor: brand.white,
    padding: size(3),
    backgroundColor: brand.white,
  },
  avatar: {width: '100%', height: '100%', borderRadius: size(48)},
  cameraBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: brand.orange,
    width: size(32),
    height: size(32),
    borderRadius: size(16),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: brand.white,
  },
  name: {
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    color: brand.text,
    marginTop: size(12),
  },
  phone: {
    fontSize: fontSize.md,
    color: brand.textMuted,
    marginTop: size(4),
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: size(20),
    backgroundColor: brand.white,
    borderRadius: radii.lg,
    paddingVertical: size(12),
    paddingHorizontal: size(24),
  },
  chip: {alignItems: 'center', flex: 1},
  chipDivider: {
    width: 1,
    height: size(32),
    backgroundColor: brand.border,
  },
  chipValue: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
  },
  chipLabel: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    marginTop: size(2),
  },
  menuSection: {
    marginTop: size(16),
    backgroundColor: brand.white,
    marginHorizontal: size(20),
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  menuBadge: {
    backgroundColor: brand.orange,
    borderRadius: radii.pill,
    minWidth: size(22),
    height: size(22),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: size(6),
  },
  menuBadgeText: {
    color: brand.white,
    fontSize: fontSize.caption,
    fontWeight: '700',
  },
});

export default ProfileScreen;
