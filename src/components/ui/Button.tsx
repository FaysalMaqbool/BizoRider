import React, {memo} from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {brand, radii, typography, fontSize} from '@/theme';
import {size} from '@/utils/sizeHelper';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  fullWidth?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  textStyle,
  fullWidth = true,
}) => {
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[variant],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.88}>
      {loading ? (
        <ActivityIndicator
          color={variant === 'ghost' ? brand.orange : brand.white}
        />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, styles[`${variant}Label`], textStyle]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: size(8),
    height: size(48),
    paddingHorizontal: size(20),
    borderRadius: radii.pill,
  },
  fullWidth: {width: '100%'},
  disabled: {opacity: 0.55},
  label: {
    fontSize: fontSize.base,
    fontFamily: typography.semibold,
  },
  primary: {backgroundColor: brand.orange},
  primaryLabel: {color: brand.white},
  secondary: {
    backgroundColor: brand.navy,
  },
  secondaryLabel: {color: brand.white},
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: brand.orange,
  },
  ghostLabel: {color: brand.orange},
  destructive: {backgroundColor: brand.error},
  destructiveLabel: {color: brand.white},
});

export default memo(Button);
