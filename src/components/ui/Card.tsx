import React, {memo} from 'react';
import {View, StyleSheet, ViewStyle} from 'react-native';
import {brand, radii, semantic} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface CardProps {
  children: React.ReactNode;
  accent?: boolean;
  accentColor?: string;
  style?: ViewStyle;
  padding?: number;
}

const Card: React.FC<CardProps> = ({
  children,
  accent = false,
  accentColor = brand.orange,
  style,
  padding = size(14),
}) => (
  <View style={[styles.card, {padding}, style]}>
    {accent ? (
      <View
        pointerEvents="none"
        style={[styles.accent, {backgroundColor: accentColor}]}
      />
    ) : null}
    {children}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: semantic.card,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: size(3),
  },
});

export default memo(Card);
