import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {radii, typography, fontSize, statusColors} from '@/theme';
import {size} from '@/utils/sizeHelper';
import i18n from '@/i18n';
import {DeliveryStatus} from '@/utils/deliveryStatus';

const LABEL_KEYS: Record<DeliveryStatus, string> = {
  [DeliveryStatus.Pending]: 'pending',
  [DeliveryStatus.InProgress]: 'inProgress',
  [DeliveryStatus.Completed]: 'completed',
  [DeliveryStatus.Cancelled]: 'cancellled',
};

interface BadgeProps {
  status: DeliveryStatus;
  label?: string;
  size?: 'sm' | 'md';
}

const Badge: React.FC<BadgeProps> = ({status, label, size: badgeSize = 'md'}) => {
  const color = statusColors[status];
  const text = label ?? i18n.t(LABEL_KEYS[status]);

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
