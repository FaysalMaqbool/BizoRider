import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import type {BottomTabBarButtonProps} from '@react-navigation/bottom-tabs';
import {brand, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

export function TabBarButton({
  children,
  onPress,
  onLongPress,
  style,
  accessibilityRole,
  accessibilityState,
  accessibilityLabel,
  testID,
}: BottomTabBarButtonProps) {
  const isSelected = accessibilityState?.selected;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      android_ripple={{color: `${brand.orange}18`, borderless: false}}
      style={({pressed}) => [styles.button, style, pressed && styles.pressed]}>
      {isSelected ? <View style={styles.activePill} /> : null}
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pressed: {
    opacity: 0.88,
  },
  activePill: {
    position: 'absolute',
    width: size(52),
    height: size(36),
    borderRadius: radii.pill,
    backgroundColor: `${brand.orange}18`,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
