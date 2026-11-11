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

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onProfile?: () => void;
  onNotifications?: () => void;
  showBack?: boolean;
  showLogo?: boolean;
  showOnlineToggle?: boolean;
  isOnline?: boolean;
  onToggleOnline?: (value: boolean) => void;
  unreadCount?: number;
}

const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  onBack,
  onProfile,
  onNotifications,
  showBack = false,
  unreadCount = 0,
}) => (
  <SafeAreaView edges={['top']} style={styles.safe}>
    <StatusBar barStyle="dark-content" backgroundColor={brand.offWhite} />
    <View style={styles.header}>
      {showBack && onBack ? (
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Feather name="chevron-left" size={size(24)} color={brand.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.backPlaceholder} />
      )}

      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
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
        ) : onProfile ? (
          <TouchableOpacity style={styles.iconBtn} onPress={onProfile}>
            <Feather name="user" size={size(20)} color={brand.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
      </View>
    </View>
  </SafeAreaView>
);

const styles = StyleSheet.create({
  safe: {backgroundColor: brand.offWhite},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: size(12),
    paddingBottom: size(12),
    gap: size(8),
  },
  backBtn: {
    width: size(44),
    height: size(44),
    borderRadius: radii.pill,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
  },
  backPlaceholder: {
    width: size(44),
    height: size(44),
  },
  titleWrap: {flex: 1, alignItems: 'center'},
  title: {
    fontSize: fontSize.lg,
    fontFamily: typography.bold,
    color: brand.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    marginTop: size(2),
    fontFamily: typography.regular,
    textAlign: 'center',
  },
  actions: {width: size(44), alignItems: 'flex-end'},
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
    backgroundColor: brand.orange,
    borderRadius: radii.pill,
    minWidth: size(16),
    height: size(16),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: size(4),
  },
  badgeText: {
    color: brand.white,
    fontSize: fontSize.caption,
    fontWeight: '700',
  },
});

export default memo(ScreenHeader);
