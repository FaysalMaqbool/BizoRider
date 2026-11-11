import React from 'react';
import {StyleSheet, Platform} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {TabBarButton} from '@/navigation/TabBarButton';
import OrderNotificationsSync from '@/components/OrderNotificationsSync';
import {Feather} from '@/components/icons';
import type {RiderTabParamList} from '@/types/navigation';
import HomeScreen from '@/screens/rider/HomeScreen';
import JobHistoryScreen from '@/screens/rider/JobHistoryScreen';
import EarningsScreen from '@/screens/rider/EarningsScreen';
import ProfileScreen from '@/screens/rider/ProfileScreen';
import i18n from '@/i18n';
import {brand, radii, shadows, layout, typography} from '@/theme';
import {size} from '@/utils/sizeHelper';

const Tab = createBottomTabNavigator<RiderTabParamList>();

const tabIcons: Record<keyof RiderTabParamList, keyof typeof Feather.glyphMap> = {
  HomeTab: 'home',
  JobsTab: 'navigation',
  EarningsTab: 'trending-up',
  ProfileTab: 'user',
};

const tabLabels: Record<keyof RiderTabParamList, () => string> = {
  HomeTab: () => i18n.t('tabHome'),
  JobsTab: () => i18n.t('tabJobs'),
  EarningsTab: () => i18n.t('tabEarnings'),
  ProfileTab: () => i18n.t('tabProfile'),
};

const RiderTabs = () => {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, size(8));
  const tabBarHeight = size(layout.floatingTabBarHeight);

  return (
    <>
      <OrderNotificationsSync />
      <Tab.Navigator
        screenOptions={({route}) => ({
          headerShown: false,
          tabBarActiveTintColor: brand.orange,
          tabBarInactiveTintColor: brand.textMuted,
          tabBarHideOnKeyboard: true,
          tabBarButton: TabBarButton,
          tabBarStyle: {
            position: 'absolute',
            left: size(16),
            right: size(16),
            bottom: bottomInset,
            height: tabBarHeight,
            backgroundColor: brand.white,
            borderRadius: radii.xl,
            borderTopWidth: 0,
            paddingTop: size(6),
            paddingBottom: size(6),
            ...shadows.md,
            ...(Platform.OS === 'android' ? {elevation: 12} : {}),
          },
          tabBarItemStyle: {
            height: size(48),
          },
          tabBarLabelStyle: styles.tabLabel,
          tabBarIcon: ({color, size: iconSize, focused}) => (
            <Feather
              name={tabIcons[route.name]}
              size={focused ? iconSize + 1 : iconSize}
              color={color}
            />
          ),
          tabBarLabel: tabLabels[route.name](),
        })}>
        <Tab.Screen name="HomeTab" component={HomeScreen} />
        <Tab.Screen name="JobsTab" component={JobHistoryScreen} />
        <Tab.Screen name="EarningsTab" component={EarningsScreen} />
        <Tab.Screen name="ProfileTab" component={ProfileScreen} />
      </Tab.Navigator>
    </>
  );
};

const styles = StyleSheet.create({
  tabLabel: {
    fontSize: size(10),
    fontFamily: typography.semibold,
    marginTop: size(2),
  },
});

export default RiderTabs;
