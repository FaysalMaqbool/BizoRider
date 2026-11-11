import React, {memo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Feather} from '@/components/icons';
import {brand, typography, fontSize, radii, gradientPresets} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface HeroCardProps {
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onPress?: () => void;
  icon?: keyof typeof Feather.glyphMap;
  variant?: 'coral' | 'soft';
  style?: ViewStyle;
  children?: React.ReactNode;
}

const HeroCard: React.FC<HeroCardProps> = ({
  title,
  subtitle,
  ctaLabel,
  onPress,
  icon = 'navigation',
  variant = 'coral',
  style,
  children,
}) => {
  const preset =
    variant === 'coral' ? gradientPresets.hero : gradientPresets.heroSoft;
  const isCoral = variant === 'coral';

  const content = (
    <LinearGradient
      colors={[...preset.colors]}
      locations={preset.locations ? [...preset.locations] : undefined}
      start={preset.start}
      end={preset.end}
      style={[styles.card, style]}>
      {isCoral ? (
        <>
          <View style={styles.shineOrb} />
          <View style={styles.shineOrbSmall} />
        </>
      ) : null}

      <View style={styles.row}>
        <View style={styles.textBlock}>
          <Text style={[styles.title, !isCoral && styles.titleDark]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, !isCoral && styles.subtitleDark]}>
              {subtitle}
            </Text>
          ) : null}
          {ctaLabel ? (
            <View style={styles.ctaRow}>
              <Text style={[styles.cta, !isCoral && styles.ctaDark]}>
                {ctaLabel}
              </Text>
              <Feather
                name="arrow-right"
                size={size(16)}
                color={isCoral ? brand.white : brand.orange}
              />
            </View>
          ) : null}
        </View>
        <View style={[styles.iconWrap, !isCoral && styles.iconWrapSoft]}>
          <Feather
            name={icon}
            size={size(28)}
            color={isCoral ? brand.white : brand.orange}
          />
        </View>
      </View>
      {children}
    </LinearGradient>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: size(20),
    borderRadius: radii.xl,
    padding: size(20),
    overflow: 'hidden',
  },
  shineOrb: {
    position: 'absolute',
    width: size(140),
    height: size(140),
    borderRadius: size(70),
    backgroundColor: 'rgba(255,255,255,0.14)',
    top: -size(40),
    right: -size(30),
  },
  shineOrbSmall: {
    position: 'absolute',
    width: size(64),
    height: size(64),
    borderRadius: size(32),
    backgroundColor: 'rgba(255,255,255,0.1)',
    bottom: size(12),
    left: size(20),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textBlock: {
    flex: 1,
    marginRight: size(12),
  },
  title: {
    fontSize: fontSize.xl,
    fontFamily: typography.bold,
    color: brand.white,
  },
  titleDark: {
    color: brand.text,
  },
  subtitle: {
    fontSize: fontSize.sm,
    color: 'rgba(255,255,255,0.9)',
    marginTop: size(4),
    fontFamily: typography.regular,
  },
  subtitleDark: {
    color: brand.textMuted,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: size(6),
    marginTop: size(12),
  },
  cta: {
    fontSize: fontSize.sm,
    fontFamily: typography.semibold,
    color: brand.white,
  },
  ctaDark: {
    color: brand.orange,
  },
  iconWrap: {
    width: size(56),
    height: size(56),
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapSoft: {
    backgroundColor: `${brand.orange}14`,
    borderColor: `${brand.orange}20`,
  },
});

export default memo(HeroCard);
