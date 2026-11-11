import React, {memo} from 'react';
import {View, StyleSheet} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Button from './Button';
import {brand} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface FloatingActionBarProps {
  primaryLabel: string;
  onPrimary: () => void;
  primaryLoading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

const FloatingActionBar: React.FC<FloatingActionBarProps> = ({
  primaryLabel,
  onPrimary,
  primaryLoading,
  secondaryLabel,
  onSecondary,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, {paddingBottom: Math.max(insets.bottom, size(12))}]}>
      {secondaryLabel && onSecondary ? (
        <Button
          label={secondaryLabel}
          onPress={onSecondary}
          variant="ghost"
          style={styles.secondary}
          fullWidth={false}
        />
      ) : null}
      <Button
        label={primaryLabel}
        onPress={onPrimary}
        loading={primaryLoading}
        style={styles.primary}
        fullWidth={!secondaryLabel}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: size(10),
    paddingHorizontal: size(16),
    paddingTop: size(10),
    backgroundColor: brand.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.border,
  },
  primary: {flex: 1},
  secondary: {flex: 1},
});

export default memo(FloatingActionBar);
