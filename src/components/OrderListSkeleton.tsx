import React, {memo} from 'react';
import {View, StyleSheet} from 'react-native';
import {brand, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

const OrderListSkeleton: React.FC = () => (
  <View style={styles.wrap}>
    {[0, 1, 2].map(key => (
      <View key={key} style={styles.card}>
        <View style={styles.row}>
          <View style={styles.blockLg} />
          <View style={styles.blockSm} />
        </View>
        <View style={styles.row}>
          <View style={styles.chip} />
          <View style={styles.chip} />
        </View>
        <View style={styles.blockMd} />
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    paddingTop: size(8),
    gap: size(14),
  },
  card: {
    marginHorizontal: size(16),
    backgroundColor: brand.white,
    borderRadius: radii.lg,
    padding: size(16),
    borderWidth: 1,
    borderColor: brand.border,
    gap: size(14),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: size(12),
  },
  blockLg: {
    flex: 1,
    height: size(18),
    borderRadius: radii.sm,
    backgroundColor: brand.surfaceMuted,
  },
  blockSm: {
    width: size(72),
    height: size(18),
    borderRadius: radii.sm,
    backgroundColor: brand.surfaceMuted,
  },
  blockMd: {
    height: size(14),
    width: '55%',
    borderRadius: radii.sm,
    backgroundColor: brand.surfaceMuted,
  },
  chip: {
    width: size(88),
    height: size(28),
    borderRadius: radii.pill,
    backgroundColor: brand.surfaceMuted,
  },
});

export default memo(OrderListSkeleton);
