import React, {memo} from 'react';
import {NativeModules, StyleSheet, View} from 'react-native';
import {
  Camera,
  MapView,
  PointAnnotation,
} from '@maplibre/maplibre-react-native';
import {brand, radii} from '@/theme';
import {size} from '@/utils/sizeHelper';

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

interface DeliveryMapPreviewProps {
  address: string;
  latitude?: number;
  longitude?: number;
  variant?: 'preview' | 'full';
}

const DeliveryMapPreview: React.FC<DeliveryMapPreviewProps> = ({
  address,
  latitude,
  longitude,
  variant = 'preview',
}) => {
  const isFull = variant === 'full';
  // Orders carry an address but no coordinates. Without them there is nothing
  // true to pin, so show no map rather than a placeholder location.
  if (
    latitude == null ||
    longitude == null ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }
  const coordinate: [number, number] = [longitude, latitude];

  if (NativeModules.MLRNModule == null) {
    return <View style={[styles.map, isFull && styles.mapFull]} />;
  }

  return (
    <View
      pointerEvents={isFull ? 'auto' : 'none'}
      style={[styles.map, isFull && styles.mapFull]}>
      <MapView
        style={StyleSheet.absoluteFill}
        mapStyle={MAP_STYLE}
        surfaceView={false}
        logoEnabled={false}
        attributionEnabled={isFull}
        attributionPosition={{bottom: 4, right: 4}}
        compassEnabled={false}
        scrollEnabled={isFull}
        zoomEnabled={isFull}
        pitchEnabled={false}
        rotateEnabled={false}>
        <Camera
          defaultSettings={{centerCoordinate: coordinate, zoomLevel: 14}}
        />
        <PointAnnotation id="delivery" coordinate={coordinate} title={address}>
          <View collapsable={false} style={styles.pin} />
        </PointAnnotation>
      </MapView>
    </View>
  );
};

const styles = StyleSheet.create({
  map: {
    height: size(120),
    borderRadius: radii.md,
    marginTop: size(10),
    overflow: 'hidden',
  },
  mapFull: {
    flex: 1,
    height: undefined,
    marginTop: 0,
    borderRadius: 0,
  },
  pin: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: brand.orange,
  },
});

export default memo(DeliveryMapPreview);
