import React, {memo} from 'react';
import {Image, StyleSheet, ImageStyle, StyleProp} from 'react-native';
import {size} from '@/utils/sizeHelper';

interface BizoLogoProps {
  variant?: 'full' | 'icon';
  width?: number;
  height?: number;
  style?: StyleProp<ImageStyle>;
}

const BizoLogo: React.FC<BizoLogoProps> = ({
  variant = 'full',
  width,
  height,
  style,
}) => {
  const source =
    variant === 'icon'
      ? require('../../assets/bizo-logo-icon.png')
      : require('../../assets/bizo-logo-full.png');

  const defaultWidth = variant === 'icon' ? size(120) : size(280);
  const defaultHeight = variant === 'icon' ? size(120) : size(100);

  return (
    <Image
      source={source}
      style={[
        styles.logo,
        {width: width ?? defaultWidth, height: height ?? defaultHeight},
        style,
      ]}
      resizeMode="contain"
    />
  );
};

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'center',
  },
});

export default memo(BizoLogo);
