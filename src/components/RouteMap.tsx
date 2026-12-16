import React, {memo, useCallback, useEffect, useMemo, useRef} from 'react';
import {NativeModules, View, StyleSheet, type ViewStyle} from 'react-native';
import {
  Camera,
  LineLayer,
  MapView,
  PointAnnotation,
  ShapeSource,
  UserLocation,
  UserTrackingMode,
  type CameraRef,
} from '@maplibre/maplibre-react-native';
import {brand} from '@/theme';

/** OpenFreeMap Liberty style. OpenStreetMap data, no API key. */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

function isPlotted(
  point?: {latitude: number; longitude: number} | null,
): point is {latitude: number; longitude: number} {
  return (
    !!point &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180 &&
    (point.latitude !== 0 || point.longitude !== 0)
  );
}

const DEFAULT_CENTER: [number, number] = [46.6753, 24.7136];

interface LatLng {
  latitude: number;
  longitude: number;
}

interface RouteMapProps {
  points: LatLng[];
  shop?: LatLng & {title?: string};
  live?: boolean;
  style?: ViewStyle;
}

function toLngLat(point: LatLng): [number, number] {
  return [point.longitude, point.latitude];
}

const RouteMap: React.FC<RouteMapProps> = ({
  points,
  shop,
  live = false,
  style,
}) => {
  const cameraRef = useRef<CameraRef>(null);
  const fittedRoute = useRef('');

  const coordinates = useMemo(() => {
    const coords = points.filter(isPlotted);
    if (isPlotted(shop)) {
      coords.push({latitude: shop.latitude, longitude: shop.longitude});
    }
    return coords;
  }, [points, shop]);

  const routeShape = useMemo(() => {
    if (coordinates.length < 2) {
      return null;
    }
    return {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: coordinates.map(toLngLat),
      },
    };
  }, [coordinates]);

  const endPoint = useMemo(() => {
    const plotted = points.filter(isPlotted);
    return plotted.length > 0 ? plotted[plotted.length - 1] : undefined;
  }, [points]);

  const focus = coordinates[coordinates.length - 1];
  const center = focus ? toLngLat(focus) : DEFAULT_CENTER;

  const fit = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera || coordinates.length === 0) {
      return;
    }
    if (coordinates.length === 1) {
      camera.setCamera({
        centerCoordinate: toLngLat(coordinates[0]),
        zoomLevel: 15,
        animationDuration: 400,
      });
      return;
    }
    const routeKey = coordinates
      .map(point => `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`)
      .join('|');
    if (live && fittedRoute.current === routeKey) {
      camera.setCamera({
        centerCoordinate: toLngLat(coordinates[coordinates.length - 1]),
        zoomLevel: 15,
        animationDuration: 400,
      });
      return;
    }
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    coordinates.forEach(point => {
      minLng = Math.min(minLng, point.longitude);
      minLat = Math.min(minLat, point.latitude);
      maxLng = Math.max(maxLng, point.longitude);
      maxLat = Math.max(maxLat, point.latitude);
    });
    camera.fitBounds([maxLng, maxLat], [minLng, minLat], 48, 400);
    fittedRoute.current = routeKey;
  }, [coordinates, live]);

  useEffect(() => {
    const timer = setTimeout(fit, 300);
    return () => clearTimeout(timer);
  }, [fit]);

  if (NativeModules.MLRNModule == null) {
    return <View style={[styles.map, style]} />;
  }

  return (
    <MapView
      style={[styles.map, style]}
      mapStyle={MAP_STYLE}
      surfaceView
      logoEnabled={false}
      attributionEnabled
      attributionPosition={{bottom: 8, right: 8}}
      compassEnabled={false}
      onDidFinishLoadingMap={fit}>
      <Camera
        ref={cameraRef}
        followUserLocation={live}
        followUserMode={UserTrackingMode.Follow}
        followZoomLevel={15}
        defaultSettings={{centerCoordinate: center, zoomLevel: 15}}
      />
      {live ? (
        <UserLocation visible androidRenderMode="compass" showsUserHeadingIndicator />
      ) : null}
      {routeShape ? (
        <ShapeSource id="route" shape={routeShape}>
          <LineLayer
            id="routeLine"
            style={{
              lineColor: brand.orange,
              lineWidth: 5,
              lineCap: 'round',
              lineJoin: 'round',
            }}
          />
        </ShapeSource>
      ) : null}
      {isPlotted(shop) ? (
        <PointAnnotation
          id="shop"
          coordinate={toLngLat(shop)}
          title={shop.title ?? 'Shop'}>
          <View collapsable={false} style={[styles.pin, styles.shopPin]} />
        </PointAnnotation>
      ) : null}
      {!live && endPoint ? (
        <PointAnnotation id="end" coordinate={toLngLat(endPoint)} title="End">
          <View collapsable={false} style={[styles.pin, styles.endPin]} />
        </PointAnnotation>
      ) : null}
    </MapView>
  );
};

const styles = StyleSheet.create({
  map: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: brand.surfaceMuted,
  },
  pin: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  shopPin: {
    backgroundColor: brand.success,
  },
  endPin: {
    backgroundColor: brand.navy,
  },
});

export default memo(RouteMap);
