import React, {memo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Feather} from '@/components/icons';
import {brand, typography, fontSize, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';
import i18n from '@/i18n';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  onNotifications?: () => void;
  unreadCount?: number;
  showOnlineToggle?: boolean;
  isOnline?: boolean;
  onToggleOnline?: (value: boolean) => void;
}

const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  onNotifications,
  unreadCount = 0,
  showOnlineToggle = false,
  isOnline = true,
  onToggleOnline,
}) => (
  <SafeAreaView edges={['top']} style={styles.safe}>
    <StatusBar barStyle="dark-content" backgroundColor={brand.offWhite} />
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={styles.actions}>
        {showOnlineToggle && onToggleOnline ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onToggleOnline(!isOnline)}
            style={[
              styles.statusChip,
              isOnline ? styles.statusOnline : styles.statusOffline,
            ]}>
            <View
              style={[
                styles.statusDot,
                {backgroundColor: isOnline ? brand.success : brand.textMuted},
              ]}
            />
            <Text
              style={[
                styles.statusText,
                {color: isOnline ? brand.success : brand.textMuted},
              ]}>
              {isOnline ? i18n.t('online') : i18n.t('offlineStatus')}
            </Text>
          </TouchableOpacity>
        ) : null}
        {onNotifications ? (
          <TouchableOpacity style={styles.iconBtn} onPress={onNotifications}>
            <Feather name="bell" size={size(20)} color={brand.text} />
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unreadCount > 9 ? '9+' : unreadCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  safe: {
    backgroundColor: brand.offWhite,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: size(20),
    paddingTop: size(6),
    paddingBottom: size(12),
  },
  titleBlock: {
    flex: 1,
    marginRight: size(12),
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    fontFamily: typography.regular,
    marginBottom: size(2),
  },
  title: {
    fontSize: size(28),
    fontFamily: typography.bold,
    color: brand.text,
    letterSpacing: -0.4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(8),
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    paddingHorizontal: size(12),
    paddingVertical: size(8),
    borderRadius: radii.pill,
  },
  statusOnline: {
    backgroundColor: `${brand.success}14`,
  },
  statusOffline: {
    backgroundColor: brand.white,
  },
  statusDot: {
    width: size(8),
    height: size(8),
    borderRadius: size(4),
  },
  statusText: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
  },
  iconBtn: {
    width: size(44),
    height: size(44),
    borderRadius: radii.pill,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
  },
  badge: {
    position: 'absolute',
    top: size(6),
    right: size(6),
    minWidth: size(16),
    height: size(16),
    borderRadius: radii.pill,
    backgroundColor: brand.orange,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: size(4),
  },
  badgeText: {
    color: brand.white,
    fontSize: fontSize.caption,
    fontFamily: typography.bold,
  },
});

export default memo(PageHeader);
