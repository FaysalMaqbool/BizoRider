import {Platform, Linking} from 'react-native';

export async function openDeliveryAddress(address: string): Promise<void> {
  if (!address?.trim()) {
    return;
  }

  const encoded = encodeURIComponent(address.trim());
  const url =
    Platform.OS === 'ios'
      ? `maps:0,0?q=${encoded}`
      : `geo:0,0?q=${encoded}`;

  const canOpen = await Linking.canOpenURL(url);
  if (canOpen) {
    await Linking.openURL(url);
    return;
  }

  await Linking.openURL(
    `https://www.google.com/maps/search/?api=1&query=${encoded}`,
  );
}

export function formatDistanceKm(distanceMeters: number | null): string | null {
  if (distanceMeters == null || Number.isNaN(distanceMeters)) {
    return null;
  }
  const km = distanceMeters / 1000;
  return km < 1 ? `${Math.round(distanceMeters)} m` : `${km.toFixed(1)} km`;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
