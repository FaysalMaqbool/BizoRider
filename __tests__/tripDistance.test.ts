import {
  applyGpsSample,
  applySanityCap,
  computeFuelAmount,
  type TripAccumulator,
} from '@/utils/tripDistance';
import {computeTripFuelSummary} from '@/utils/tripHistory';
import {parseVehicleRate} from '@/utils/apiResponse';
import type {CompletedTrip} from '@/features/trip/tripSlice';

const emptyAcc = (): TripAccumulator => ({
  rawMeters: 0,
  billedMeters: 0,
  sampleCount: 0,
});

describe('GPS trip filters', () => {
  it('drops low-accuracy samples', () => {
    const result = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 120,
      timestamp: 1_000,
    });
    expect(result.accepted).toBe(false);
    expect(result.acc.sampleCount).toBe(0);
  });

  it('accepts samples with unknown accuracy so Android fixes still count', () => {
    const result = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: null,
      timestamp: 1_000,
    });
    expect(result.accepted).toBe(true);
  });

  it('accepts the first accurate point with zero distance', () => {
    const result = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 10,
      timestamp: 1_000,
    });
    expect(result.accepted).toBe(true);
    expect(result.billedDelta).toBe(0);
    expect(result.acc.sampleCount).toBe(1);
  });

  it('bills real movement and ignores GPS jitter', () => {
    const first = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 0,
    });

    const jitter = applyGpsSample(first.acc, {
      latitude: 24.71362,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 5_000,
    });
    expect(jitter.billedDelta).toBe(0);
    expect(jitter.acc.lastAccepted?.latitude).toBe(24.7136);

    const moved = applyGpsSample(jitter.acc, {
      latitude: 24.71385,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 15_000,
    });
    expect(moved.accepted).toBe(true);
    expect(moved.billedDelta).toBeGreaterThan(15);
    expect(moved.acc.billedMeters).toBeGreaterThan(15);
  });

  it('does not bill an 8 m GPS wobble between ticks', () => {
    const first = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 0,
    });
    const moved = applyGpsSample(first.acc, {
      latitude: 24.71367,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 5_000,
    });
    expect(moved.billedDelta).toBe(0);
  });

  it('accumulates sub-threshold ticks instead of resetting the origin', () => {
    let acc = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 0,
    }).acc;
    acc = applyGpsSample(acc, {
      latitude: 24.71362,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 5_000,
    }).acc;
    const third = applyGpsSample(acc, {
      latitude: 24.7141,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 10_000,
    });
    expect(third.billedDelta).toBeGreaterThan(25);
  });

  it('re-anchors teleport jumps without billing', () => {
    const first = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 0,
    });
    const jump = applyGpsSample(first.acc, {
      latitude: 25.7136,
      longitude: 47.6753,
      accuracy: 8,
      timestamp: 1_000,
    });
    expect(jump.acc.billedMeters).toBe(0);
    expect(jump.acc.lastAccepted?.latitude).toBe(25.7136);
  });

  it('does not bill idle/parked movement', () => {
    const first = applyGpsSample(emptyAcc(), {
      latitude: 24.7136,
      longitude: 46.6753,
      accuracy: 8,
      timestamp: 0,
    });
    const idle = applyGpsSample(first.acc, {
      latitude: 24.71368,
      longitude: 46.6753,
      accuracy: 8,
      speed: 0.1,
      timestamp: 40_000,
    });
    expect(idle.billedDelta).toBe(0);
    expect(idle.rawDelta).toBeGreaterThan(0);
  });
});

describe('fuel and sanity cap', () => {
  it('computes fuel as billed km times rate', () => {
    expect(computeFuelAmount(12.5, 2.4)).toBeCloseTo(30);
  });

  it('returns null when the manager rate is missing', () => {
    expect(computeFuelAmount(10, null)).toBeNull();
    expect(computeFuelAmount(10, 0)).toBeNull();
    expect(computeFuelAmount(10, undefined)).toBeNull();
  });

  it('caps billed meters against straight-line distance', () => {
    const origin = {latitude: 24.7136, longitude: 46.6753};
    const dest = {latitude: 24.7236, longitude: 46.6753};
    const capped = applySanityCap(50_000, origin, dest);
    expect(capped).toBeLessThan(50_000);
    expect(capped).toBeGreaterThan(1000);
  });
});

describe('parseVehicleRate', () => {
  it('reads wrapped manager payloads', () => {
    expect(
      parseVehicleRate({
        IsSuccess: true,
        Data: {truckCode: 'T-1', ratePerKm: 3.5, currency: 'SAR'},
      }),
    ).toEqual({truckCode: 'T-1', ratePerKm: 3.5, currency: 'SAR'});
  });

  it('never invents a rate', () => {
    expect(parseVehicleRate({IsSuccess: true, Data: {}})).toBeNull();
    expect(parseVehicleRate({IsSuccess: false, Data: {ratePerKm: 4}})).toBeNull();
  });
});

describe('trip fuel summary', () => {
  const trip = (overrides: Partial<CompletedTrip>): CompletedTrip => ({
    invoiceNumber: 'INV-1',
    startedAt: '2026-09-21T08:00:00.000Z',
    endedAt: '2026-09-21T09:00:00.000Z',
    billedMeters: 10000,
    rawMeters: 11000,
    sampleCount: 20,
    fuelAmount: 25,
    ratePerKm: 2.5,
    truckCode: 'T-1',
    currency: 'SAR',
    ...overrides,
  });

  it('sums billed km and fuel, and flags pending rate', () => {
    const summary = computeTripFuelSummary([
      trip({}),
      trip({invoiceNumber: 'INV-2', fuelAmount: null, ratePerKm: null}),
    ]);
    expect(summary.billedKm).toBe(20);
    expect(summary.fuelAmount).toBe(25);
    expect(summary.pendingFuel).toBe(true);
  });
});
