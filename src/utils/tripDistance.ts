import {haversineDistanceKm} from '@/utils/openMaps';

export const MAX_ACCURACY_M = 80;
export const MAX_SPEED_MPS = 40;
/** Ignore GPS wobble. Real riding still counts once the bike clears this gap. */
export const MIN_MOVE_M = 25;
export const IDLE_SPEED_MPS = 0.35;
export const SANITY_DETOUR_FACTOR = 1.5;
export const MAX_STORED_TRIP_POINTS = 40;
/** Re-anchor without billing after a long GPS gap (app sleep / signal loss). */
export const GPS_RESUME_GAP_SEC = 90;

export interface GpsSample {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  speed?: number | null;
  timestamp: number;
}

export interface TripPoint {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export interface TripAccumulator {
  lastAccepted?: TripPoint;
  rawMeters: number;
  billedMeters: number;
  sampleCount: number;
}

export function isAccurateEnough(accuracy?: number | null): boolean {
  if (accuracy == null || Number.isNaN(accuracy) || accuracy <= 0) {
    return true;
  }
  return accuracy <= MAX_ACCURACY_M;
}

export function computeFuelAmount(
  billedKm: number,
  ratePerKm: number | null | undefined,
): number | null {
  if (ratePerKm == null || !Number.isFinite(ratePerKm) || ratePerKm <= 0) {
    return null;
  }
  if (!Number.isFinite(billedKm) || billedKm < 0) {
    return null;
  }
  return billedKm * ratePerKm;
}

export function applySanityCap(
  billedMeters: number,
  origin?: {latitude: number; longitude: number} | null,
  destination?: {latitude: number; longitude: number} | null,
): number {
  if (!origin || !destination) {
    return billedMeters;
  }
  const straightKm = haversineDistanceKm(
    origin.latitude,
    origin.longitude,
    destination.latitude,
    destination.longitude,
  );
  const capMeters = straightKm * 1000 * SANITY_DETOUR_FACTOR;
  return Math.min(billedMeters, capMeters);
}

export function applyGpsSample(
  acc: TripAccumulator,
  sample: GpsSample,
): {acc: TripAccumulator; accepted: boolean; billedDelta: number; rawDelta: number} {
  if (!isAccurateEnough(sample.accuracy)) {
    return {acc, accepted: false, billedDelta: 0, rawDelta: 0};
  }

  const point: TripPoint = {
    latitude: sample.latitude,
    longitude: sample.longitude,
    timestamp: sample.timestamp,
  };

  if (!acc.lastAccepted) {
    return {
      acc: {
        ...acc,
        lastAccepted: point,
        sampleCount: acc.sampleCount + 1,
      },
      accepted: true,
      billedDelta: 0,
      rawDelta: 0,
    };
  }

  const dtSec = Math.max(0, (sample.timestamp - acc.lastAccepted.timestamp) / 1000);
  const distanceMeters =
    haversineDistanceKm(
      acc.lastAccepted.latitude,
      acc.lastAccepted.longitude,
      sample.latitude,
      sample.longitude,
    ) * 1000;

  const computedSpeed = dtSec > 0 ? distanceMeters / dtSec : 0;

  if (dtSec >= GPS_RESUME_GAP_SEC) {
    const resumeWithoutBilling =
      computedSpeed > MAX_SPEED_MPS || computedSpeed < IDLE_SPEED_MPS;
    if (resumeWithoutBilling) {
      return {
        acc: {
          ...acc,
          lastAccepted: point,
          sampleCount: acc.sampleCount + 1,
        },
        accepted: true,
        billedDelta: 0,
        rawDelta: 0,
      };
    }
  }

  if (computedSpeed > MAX_SPEED_MPS) {
    return {
      acc: {
        ...acc,
        lastAccepted: point,
        sampleCount: acc.sampleCount + 1,
      },
      accepted: true,
      billedDelta: 0,
      rawDelta: 0,
    };
  }

  // A second listener often repeats the same moment a second or two later.
  // Billing both traces is what turned a 7 km road into about 13 km.
  if (dtSec < 3 && computedSpeed <= MAX_SPEED_MPS) {
    return {
      acc: {
        ...acc,
        sampleCount: acc.sampleCount + 1,
      },
      accepted: false,
      billedDelta: 0,
      rawDelta: 0,
    };
  }

  const reportedSpeed =
    sample.speed != null && sample.speed >= 0 ? sample.speed : computedSpeed;
  const isIdle = reportedSpeed < IDLE_SPEED_MPS && computedSpeed < IDLE_SPEED_MPS;
  const isJitter = distanceMeters < MIN_MOVE_M;

  if (isJitter) {
    return {
      acc: {
        ...acc,
        sampleCount: acc.sampleCount + 1,
      },
      accepted: false,
      billedDelta: 0,
      rawDelta: distanceMeters,
    };
  }

  const rawDelta = distanceMeters;
  const billedDelta = isIdle ? 0 : distanceMeters;

  return {
    acc: {
      lastAccepted: point,
      rawMeters: acc.rawMeters + rawDelta,
      billedMeters: acc.billedMeters + billedDelta,
      sampleCount: acc.sampleCount + 1,
    },
    accepted: true,
    billedDelta,
    rawDelta,
  };
}

export function downsamplePoints(points: TripPoint[], next: TripPoint): TripPoint[] {
  const merged = [...points, next];
  if (merged.length <= MAX_STORED_TRIP_POINTS) {
    return merged;
  }
  return merged.slice(merged.length - MAX_STORED_TRIP_POINTS);
}
