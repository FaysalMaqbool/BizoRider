import React from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Feather} from '@/components/icons';
import i18n from '@/i18n';
import {brand, fontSize, radii, semantic, statusColors, typography} from '@/theme';
import {formatCurrency} from '@/utils/earnings';
import type {RiderJobOrder} from '@/utils/riderApi';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus, readDeliveryStatus, toDeliveryStatus} from '@/utils/deliveryStatus';

function orderTone(status: string): string {
  return statusColors[toDeliveryStatus(status)];
}

export function orderStatusLabel(status: string): string {
  if (/fail/i.test(status)) {
    return i18n.t('orderFailed');
  }
  switch (readDeliveryStatus(status)) {
    case DeliveryStatus.Completed:
      return i18n.t('deliveredStop');
    case DeliveryStatus.InProgress:
      return i18n.t('inProgress');
    case DeliveryStatus.Cancelled:
      return i18n.t('cancellled');
    case DeliveryStatus.Pending:
      return i18n.t('pending');
  }
  // 0 and blank mean the status was never set.
  return !status || status === '0'
    ? i18n.t('pending')
    : status.charAt(0).toUpperCase() + status.slice(1);
}

function formatWhen(value: string): string {
  if (!value) {
    return '';
  }
  const when = new Date(value);
  if (Number.isNaN(when.getTime()) || when.getFullYear() < 2010) {
    return '';
  }
  return when.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface Props {
  order: RiderJobOrder;
  onPress: (order: RiderJobOrder) => void;
  /** Show the delivered time instead of the order time when known. */
  preferDeliveredTime?: boolean;
}

/** One order inside a rider job (SelectAllByRider `DeliveredOrders`). */
const JobOrderCard: React.FC<Props> = ({order, onPress, preferDeliveredTime}) => {
  const tone = orderTone(order.status);
  const delivered = preferDeliveredTime ? formatWhen(order.deliveredOn) : '';
  const time = delivered
    ? `${i18n.t('deliveredStop')} ${delivered}`
    : formatWhen(order.orderedAt);
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(order)}
      accessibilityRole="button"
      accessibilityLabel={order.orderCode}
      style={styles.card}>
      <View style={styles.copy}>
        <Text style={styles.code}>#{order.orderCode}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[order.customerName, time].filter(Boolean).join('  ·  ')}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>PKR {formatCurrency(order.amount)}</Text>
        <View style={styles.tags}>
          <Text style={[styles.tag, {color: tone}]}>{orderStatusLabel(order.status)}</Text>
          <Text
            style={[styles.tag, {color: order.isPaid ? brand.success : brand.textMuted}]}>
            {order.isPaid ? i18n.t('paid') : i18n.t('unpaid')}
          </Text>
        </View>
      </View>
      <Feather name="chevron-right" size={size(16)} color={brand.textMuted} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(10),
    paddingHorizontal: size(12),
    paddingVertical: size(10),
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: semantic.background,
  },
  copy: {flex: 1},
  code: {
    fontSize: fontSize.sm,
    fontFamily: typography.bold,
    color: brand.text,
  },
  meta: {
    marginTop: size(2),
    fontSize: fontSize.xs,
    color: brand.textMuted,
  },
  right: {alignItems: 'flex-end'},
  amount: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.navy,
  },
  tags: {flexDirection: 'row', gap: size(8), marginTop: size(2)},
  tag: {
    fontSize: fontSize.xs,
    fontFamily: typography.semibold,
  },
});

export default JobOrderCard;
