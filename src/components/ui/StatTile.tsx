import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, radii, typography, fontSize} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface StatTileProps {
  label: string;
  value: string | number;
  icon: keyof typeof Feather.glyphMap;
  color?: string;
  accent?: string;
  horizontal?: boolean;
}

const StatTile: React.FC<StatTileProps> = ({
  label,
  value,
  icon,
  color = brand.text,
  accent = brand.orange,
  horizontal = false,
}) => (
  <View style={[styles.tile, horizontal && styles.tileHorizontal]}>
    <View style={[styles.iconWrap, {backgroundColor: `${accent}16`}]}>
      <Feather name={icon} size={size(16)} color={accent} />
    </View>
    <View style={horizontal ? styles.textWrap : styles.textStack}>
      <Text style={[styles.value, {color}]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: brand.white,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.border,
    paddingVertical: size(14),
    paddingHorizontal: size(12),
    alignItems: 'flex-start',
  },
  tileHorizontal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(10),
  },
  textWrap: {flex: 1},
  textStack: {marginTop: size(10), width: '100%'},
  iconWrap: {
    width: size(32),
    height: size(32),
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    letterSpacing: -0.3,
  },
  label: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    marginTop: size(2),
    fontFamily: typography.regular,
  },
});

export default memo(StatTile);
