import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Feather} from '@/components/icons';
import {isInProgressUpdate, updateOrderCode} from '@/features/outbox/outboxSlice';
import {flushOutbox} from '@/features/outbox/outboxSync';
import {useAppSelector} from '@/store/hooks';
import i18n from '@/i18n';
import {brand, fontSize, radii, typography} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface Props {
  /** Only show when this order has queued updates. */
  orderCode?: string;
  style?: object;
}

/** Tells the rider that order updates are saved on the phone and not on the server yet. */
const PendingSyncBanner: React.FC<Props> = ({orderCode, style}) => {
  const riderCode = useAppSelector(s => s.auth.user?.RiderCode ?? '');
  const count = useAppSelector(
    s =>
      s.outbox.items.filter(
        item =>
          item.riderCode === riderCode &&
          !isInProgressUpdate(item) &&
          (!orderCode || updateOrderCode(item) === orderCode),
      ).length,
  );
  const [syncing, setSyncing] = useState(false);

  if (count === 0) {
    return null;
  }

  const message = orderCode
    ? i18n.t('orderUpdateWaiting')
    : count === 1
      ? i18n.t('updateWaiting')
      : i18n.t('updatesWaiting', {count});

  const syncNow = async () => {
    setSyncing(true);
    try {
      await flushOutbox();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <View style={[styles.banner, style]} accessibilityRole="alert">
      <Feather name="wifi-off" size={size(16)} color={brand.warning} />
      <Text style={styles.text}>{message}</Text>
      {syncing ? (
        <ActivityIndicator size="small" color={brand.warning} />
      ) : (
        <TouchableOpacity
          onPress={() => {
            void syncNow();
          }}
          hitSlop={8}
          accessibilityRole="button">
          <Text style={styles.action}>{i18n.t('syncNow')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(8),
    paddingHorizontal: size(12),
    paddingVertical: size(10),
    borderRadius: radii.md,
    backgroundColor: `${brand.warning}18`,
  },
  text: {
    flex: 1,
    fontSize: fontSize.sm,
    color: brand.text,
  },
  action: {
    fontSize: fontSize.sm,
    fontFamily: typography.bold,
    color: brand.warning,
  },
});

export default PendingSyncBanner;
