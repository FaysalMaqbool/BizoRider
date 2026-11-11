import React, {memo, useState} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  I18nManager,
} from 'react-native';
import {brand, radii, typography, fontSize} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  suffix?: string;
}

const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  rightIcon,
  suffix,
  style,
  onFocus,
  onBlur,
  ...props
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.row,
          focused && styles.rowFocused,
          error ? styles.rowError : null,
        ]}>
        {leftIcon}
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={brand.textMuted}
          textAlign={I18nManager.isRTL ? 'right' : 'left'}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
        {rightIcon}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {marginBottom: size(4)},
  label: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.text,
    marginBottom: size(8),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: brand.border,
    borderRadius: radii.pill,
    paddingHorizontal: size(18),
    backgroundColor: brand.white,
    gap: size(10),
    minHeight: size(52),
  },
  rowFocused: {
    borderColor: brand.orange,
    backgroundColor: brand.white,
  },
  rowError: {borderColor: brand.error},
  input: {
    flex: 1,
    fontSize: fontSize.base,
    color: brand.text,
    fontFamily: typography.regular,
    paddingVertical: size(12),
  },
  suffix: {
    fontSize: fontSize.xs,
    color: brand.textMuted,
    maxWidth: size(120),
  },
  error: {
    color: brand.error,
    fontSize: fontSize.xs,
    marginTop: size(6),
  },
});

export default memo(Input);
