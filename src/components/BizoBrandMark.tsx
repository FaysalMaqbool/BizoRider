import React, {memo} from 'react';
import {View, Text, Image, StyleSheet} from 'react-native';
import {brand, fontSize, typography, radii, shadows} from '@/theme';
import {size} from '@/utils/sizeHelper';

interface BizoBrandMarkProps {
  variant?: 'compact' | 'hero';
  showPortal?: boolean;
  onDark?: boolean;
}

const BizoBrandMark: React.FC<BizoBrandMarkProps> = ({
  variant = 'hero',
  showPortal = false,
  onDark = false,
}) => {
  const isHero = variant === 'hero';
  const iconSize = isHero ? size(52) : size(28);
  const discSize = isHero ? size(88) : size(40);

  return (
    <View style={[styles.wrap, !isHero && styles.wrapCompact]}>
      <View
        style={[
          styles.disc,
          onDark && styles.discOnDark,
          {
            width: discSize,
            height: discSize,
            borderRadius: discSize / 2,
          },
        ]}>
        <Image
          source={require('../../assets/bizo-logo-icon.png')}
          style={{width: iconSize, height: iconSize}}
          resizeMode="contain"
        />
      </View>

      {isHero ? (
        <View style={styles.textBlock}>
          <Text style={styles.wordmark}>
            <Text style={[styles.biz, onDark && styles.bizOnDark]}>biz</Text>
            <Text style={styles.o}>o</Text>
          </Text>
          {showPortal ? (
            <>
              <View style={styles.rule} />
              <Text style={[styles.portal, onDark && styles.portalOnDark]}>
                Rider Portal
              </Text>
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  wrapCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  disc: {
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  discOnDark: {
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  textBlock: {
    alignItems: 'center',
    marginTop: size(16),
  },
  wordmark: {
    fontSize: fontSize.hero,
    fontFamily: typography.bold,
    letterSpacing: -0.5,
  },
  biz: {
    color: brand.text,
  },
  bizOnDark: {
    color: brand.white,
  },
  o: {
    color: brand.orange,
  },
  rule: {
    width: size(32),
    height: size(3),
    borderRadius: radii.pill,
    backgroundColor: brand.orange,
    marginTop: size(10),
    marginBottom: size(8),
  },
  portal: {
    color: brand.orange,
    fontSize: fontSize.xs,
    fontWeight: '700',
    letterSpacing: 4,
    textTransform: 'uppercase',
  },
  portalOnDark: {
    color: brand.peach,
  },
});

export default memo(BizoBrandMark);
