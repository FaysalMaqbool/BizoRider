import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {brand, radii, typography, fontSize, statusColors} from '@/theme';
import {size} from '@/utils/sizeHelper';
import i18n from '@/i18n';

interface BadgeProps {
  status: number;
  label?: string;
  size?: 'sm' | 'md';
}

const Badge: React.FC<BadgeProps> = ({status, label, size: badgeSize = 'md'}) => {
  const color = statusColors[status] ?? brand.textMuted;
  const text =
    label ??
    (status === 0
      ? i18n.t('pending')
      : status === 1
        ? i18n.t('completed')
        : i18n.t('cancellled'));

  return (
    <View
      style={[
        styles.badge,
        badgeSize === 'sm' && styles.badgeSm,
        {backgroundColor: `${color}14`},
      ]}>
      <View style={[styles.dot, {backgroundColor: color}]} />
      <Text style={[styles.text, badgeSize === 'sm' && styles.textSm, {color}]}>
        {text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    paddingHorizontal: size(10),
    paddingVertical: size(5),
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: size(8),
    paddingVertical: size(3),
  },
  dot: {
    width: size(6),
    height: size(6),
    borderRadius: size(3),
  },
  text: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
  },
  textSm: {fontSize: fontSize.caption},
});

export default memo(Badge);
