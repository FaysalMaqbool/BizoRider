import React, {memo} from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {Feather} from '@/components/icons';
import Button from './Button';
import {brand, typography, fontSize, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface EmptyStateProps {
  icon?: keyof typeof Feather.glyphMap;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
  actionVariant?: 'primary' | 'ghost';
  compact?: boolean;
}

const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'inbox',
  title,
  message,
  actionLabel,
  onAction,
  loading,
  actionVariant = 'ghost',
  compact = false,
}) => (
  <View style={[styles.wrap, compact && styles.wrapCompact]}>
    <View style={[styles.iconCircle, compact && styles.iconCircleCompact]}>
      <Feather name={icon} size={compact ? size(32) : size(40)} color={brand.orange} />
    </View>
    <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
    {message ? <Text style={styles.message}>{message}</Text> : null}
    {actionLabel && onAction ? (
      <Button
        label={actionLabel}
        onPress={onAction}
        loading={loading}
        variant={actionVariant}
        style={styles.btn}
        fullWidth={false}
      />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: size(32),
    paddingVertical: size(56),
  },
  wrapCompact: {
    flex: undefined,
    paddingVertical: size(40),
    minHeight: size(280),
  },
  iconCircle: {
    width: size(88),
    height: size(88),
    borderRadius: radii.xl,
    backgroundColor: `${brand.orange}12`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: size(24),
  },
  iconCircleCompact: {
    width: size(72),
    height: size(72),
    marginBottom: size(20),
  },
  title: {
    fontSize: fontSize.xl,
    fontFamily: typography.semibold,
    color: brand.text,
    textAlign: 'center',
  },
  titleCompact: {
    fontSize: fontSize.lg,
  },
  message: {
    fontSize: fontSize.md,
    color: brand.textMuted,
    textAlign: 'center',
    marginTop: size(10),
    lineHeight: size(22),
    fontFamily: typography.regular,
  },
  btn: {marginTop: size(24), paddingHorizontal: size(28)},
});

export default memo(EmptyState);
