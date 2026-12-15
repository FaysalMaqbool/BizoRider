import React, {memo, useCallback} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {TouchableOpacity} from 'react-native-gesture-handler';
import {Feather} from '@/components/icons';
import i18n from '@/i18n';
import type {OrderListItem} from '@/types/api';
import {Badge} from '@/components/ui';
import {brand, radii, typography, fontSize, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';
import {DeliveryStatus, isOpenStatus} from '@/utils/deliveryStatus';

interface OrderCardProps {
  item: OrderListItem;
  distanceLabel?: string | null;
  onPress: (item: OrderListItem) => void;
  compact?: boolean;
}

const formatAmount = (value: number) => {
  const amount = Number(value);
  if (Number.isNaN(amount)) return String(value);
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

/** 2026-11-10T21:58:00 → 2026-11-10 21:58; other formats are shown as sent. */
const formatDate = (value: string) =>
  value.replace(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}).*$/, '$1 $2');

const displayName = (item: OrderListItem) => {
  const name = item.BuyerName?.trim();
  if (name) return name;
  return `${i18n.t('order')} #${item.InvoiceNumber}`;
};

const OrderCard: React.FC<OrderCardProps> = ({
  item,
  distanceLabel,
  onPress,
  compact = false,
}) => {
  const handlePress = useCallback(() => onPress(item), [item, onPress]);
  const isCancelled = item.DeliveryStatus === DeliveryStatus.Cancelled;
  const isOpen = isOpenStatus(item.DeliveryStatus);
  const isInProgress = item.DeliveryStatus === DeliveryStatus.InProgress;
  const isDone = item.DeliveryStatus === DeliveryStatus.Completed;
  const name = displayName(item);
  const hasBuyer = Boolean(item.BuyerName?.trim());

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={isCancelled}
      activeOpacity={0.9}
      style={[
        styles.card,
        compact && styles.cardCompact,
        isCancelled && styles.disabled,
      ]}>
      <View
        style={[
          styles.accent,
          isOpen && styles.accentPending,
          isDone && styles.accentDone,
        ]}
      />

      <View style={styles.body}>
        <View
          style={[
            styles.iconWrap,
            isOpen && styles.iconPending,
            isDone && styles.iconDone,
          ]}>
          <Feather
            name={hasBuyer ? 'user' : 'package'}
            size={size(16)}
            color={isDone ? brand.success : brand.orange}
          />
        </View>

        <View style={styles.main}>
          <View style={styles.row}>
            <Text style={styles.buyerName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.amount} numberOfLines={1}>
              {formatAmount(item.NetAmount)}
            </Text>
          </View>
          <View style={styles.row}>
            <View style={styles.meta}>
              <Text style={styles.invoice}>#{item.InvoiceNumber}</Text>
              {item.InvoiceDate ? (
                <Text style={styles.dotMeta}> · {formatDate(item.InvoiceDate)}</Text>
              ) : null}
              {distanceLabel ? (
                <Text style={styles.dotMeta}> · {distanceLabel}</Text>
              ) : null}
            </View>
            <Badge status={item.DeliveryStatus} size="sm" />
          </View>
          {!compact ? (
            <View style={styles.actionRow}>
              <Text style={[styles.action, isOpen && styles.actionPending]}>
                {isInProgress
                  ? i18n.t('continueDelivery')
                  : isOpen
                    ? i18n.t('startDelivery')
                    : i18n.t('detail')}
              </Text>
              <Feather
                name="chevron-right"
                size={14}
                color={isOpen ? brand.orange : brand.textMuted}
              />
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: size(20),
    marginBottom: size(8),
    backgroundColor: semantic.card,
    borderRadius: radii.md,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
  },
  cardCompact: {
    marginHorizontal: 0,
    marginBottom: size(6),
  },
  disabled: {opacity: 0.5},
  accent: {
    width: size(3),
    backgroundColor: brand.border,
  },
  accentPending: {backgroundColor: brand.orange},
  accentDone: {backgroundColor: brand.success},
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(10),
    paddingVertical: size(12),
    paddingHorizontal: size(12),
  },
  iconWrap: {
    width: size(36),
    height: size(36),
    borderRadius: size(10),
    backgroundColor: `${brand.orange}14`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPending: {backgroundColor: `${brand.orange}14`},
  iconDone: {backgroundColor: `${brand.success}14`},
  main: {flex: 1, minWidth: 0},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: size(8),
  },
  buyerName: {
    flex: 1,
    fontSize: fontSize.base,
    fontFamily: typography.bold,
    color: brand.text,
  },
  amount: {
    fontSize: fontSize.base,
    fontFamily: typography.bold,
    color: brand.text,
  },
  meta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: size(3),
  },
  invoice: {
    fontSize: fontSize.xs,
    color: brand.orange,
    fontFamily: typography.semibold,
  },
  dotMeta: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    fontFamily: typography.regular,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: size(2),
    marginTop: size(4),
  },
  action: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    fontFamily: typography.semibold,
  },
  actionPending: {
    color: brand.orange,
  },
});

export default memo(OrderCard);
