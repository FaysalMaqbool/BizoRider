import type {EarningsPeriod} from '@/utils/earnings';
import {getPeriodStart} from '@/utils/earnings';
import type {CompletedTrip} from '@/features/trip/tripSlice';
import {computeFuelAmount} from '@/utils/tripDistance';

export interface TripFuelSummary {
  tripCount: number;
  billedKm: number;
  fuelAmount: number | null;
  pendingFuel: boolean;
}

export function filterTripsByPeriod(
  trips: CompletedTrip[],
  period: EarningsPeriod,
  now = new Date(),
): CompletedTrip[] {
  const start = getPeriodStart(period, now);
  return trips.filter(trip => {
    const ended = new Date(trip.endedAt);
    return !Number.isNaN(ended.getTime()) && ended >= start;
  });
}

export function computeTripFuelSummary(trips: CompletedTrip[]): TripFuelSummary {
  const billedKm = trips.reduce((sum, t) => sum + t.billedMeters / 1000, 0);
  let fuelSum = 0;
  let hasFuel = false;
  let pendingFuel = false;

  for (const trip of trips) {
    const amount =
      trip.fuelAmount ??
      computeFuelAmount(trip.billedMeters / 1000, trip.ratePerKm);
    if (amount == null) {
      pendingFuel = true;
    } else {
      fuelSum += amount;
      hasFuel = true;
    }
  }

  return {
    tripCount: trips.length,
    billedKm,
    fuelAmount: hasFuel ? fuelSum : null,
    pendingFuel: pendingFuel && trips.length > 0,
  };
}
