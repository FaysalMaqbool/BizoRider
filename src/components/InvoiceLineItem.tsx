import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import type {ProductItem} from '@/types/api';
import {brand} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface InvoiceLineItemProps {
  item: ProductItem;
  isLast: boolean;
}

const InvoiceLineItem: React.FC<InvoiceLineItemProps> = ({item, isLast}) => (
  <View style={[styles.row, !isLast && styles.border]}>
    <View style={styles.info}>
      <Text style={styles.name} numberOfLines={2}>
        {item.ProductName}
      </Text>
      <Text style={styles.qty}>
        {item.QTY}x {item.UOMName}
      </Text>
    </View>
    <Text style={styles.price}>
      PKR {Number(item.NetPrice).toFixed(2)}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: size(8),
  },
  border: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: brand.border,
  },
  info: {flex: 1, paddingRight: size(12)},
  name: {
    fontSize: size(14),
    fontWeight: '600',
    color: brand.navy,
  },
  qty: {
    fontSize: size(12),
    color: brand.textMuted,
    marginTop: size(4),
  },
  price: {
    fontSize: size(14),
    fontWeight: '700',
    color: brand.orange,
  },
});

export default memo(InvoiceLineItem);
