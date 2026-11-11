import React, {memo} from 'react';
import {StyleSheet, View, ViewStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {
  gradientPresets,
  type GradientPresetName,
} from '@/theme';

interface AppGradientProps {
  preset: GradientPresetName;
  style?: ViewStyle;
  children?: React.ReactNode;
  /** Soft light orbs for full-screen auth backgrounds */
  glow?: boolean;
}

const AppGradient: React.FC<AppGradientProps> = ({
  preset,
  style,
  children,
  glow = false,
}) => {
  const config = gradientPresets[preset];

  return (
    <LinearGradient
      colors={[...config.colors]}
      locations={config.locations ? [...config.locations] : undefined}
      start={config.start}
      end={config.end}
      style={style}>
      {glow ? (
        <>
          <View style={[styles.glowOrb, styles.glowOrbTop]} />
          <View style={[styles.glowOrb, styles.glowOrbBottom]} />
        </>
      ) : null}
      {children}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  glowOrb: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  glowOrbTop: {
    width: 280,
    height: 280,
    top: -80,
    right: -60,
  },
  glowOrbBottom: {
    width: 220,
    height: 220,
    bottom: 40,
    left: -70,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
});

export default memo(AppGradient);
