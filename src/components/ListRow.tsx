import React, {memo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import {Feather} from '@/components/icons';
import {brand, typography, fontSize, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface ListRowProps {
  label: string;
  subtitle?: string;
  icon?: keyof typeof Feather.glyphMap;
  iconColor?: string;
  iconBg?: string;
  onPress?: () => void;
  destructive?: boolean;
  showChevron?: boolean;
  subtitleLines?: number;
  rightElement?: React.ReactNode;
  style?: ViewStyle;
}

const ListRow: React.FC<ListRowProps> = ({
  label,
  subtitle,
  icon,
  iconColor = brand.orange,
  iconBg = `${brand.orange}14`,
  onPress,
  destructive = false,
  showChevron = true,
  subtitleLines = 1,
  rightElement,
  style,
}) => {
  const content = (
    <View style={[styles.row, style]}>
      {icon ? (
        <View style={[styles.iconWrap, {backgroundColor: iconBg}]}>
          <Feather
            name={icon}
            size={size(18)}
            color={destructive ? brand.error : iconColor}
          />
        </View>
      ) : null}
      <View style={styles.textBlock}>
        <Text
          style={[styles.label, destructive && styles.destructive]}
          numberOfLines={1}>
          {label}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightElement ??
        (showChevron && onPress ? (
          <Feather name="chevron-right" size={size(18)} color={brand.textMuted} />
        ) : null)}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(14),
    paddingVertical: size(14),
    paddingHorizontal: size(20),
  },
  iconWrap: {
    width: size(40),
    height: size(40),
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
  },
  label: {
    fontSize: fontSize.base,
    fontFamily: typography.semibold,
    color: brand.text,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: brand.textMuted,
    marginTop: size(2),
    fontFamily: typography.regular,
  },
  destructive: {
    color: brand.error,
  },
});

export default memo(ListRow);
