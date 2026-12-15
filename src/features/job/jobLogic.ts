import type {OrderListItem} from '@/types/api';
import {haversineDistanceKm} from '@/utils/openMaps';
import type {TripPoint} from '@/utils/tripDistance';
import type {JobPhase, JobStop, ShopPremises} from '@/features/job/jobTypes';

/** Bike must be inside this radius of the start point to finish a job. */
export const SHOP_PREMISES_RADIUS_M = 120;
export const MAX_JOB_ROUTE_POINTS = 300;
export const MAX_JOB_HISTORY = 40;

export function distanceToShopMeters(
  point: {latitude: number; longitude: number},
  shop: {latitude: number; longitude: number},
): number {
  return (
    haversineDistanceKm(point.latitude, point.longitude, shop.latitude, shop.longitude) *
    1000
  );
}

export function isInsidePremises(
  point: {latitude: number; longitude: number},
  shop: ShopPremises,
): boolean {
  return distanceToShopMeters(point, shop) <= shop.radiusMeters;
}

/**
 * Hard ceiling for points still waiting to be uploaded (about 7 hours of
 * 5-second fixes). Only reached if the server is unreachable for a whole shift.
 */
export const MAX_UNSYNCED_ROUTE_POINTS = 5000;

/** Evenly thin a list to `max` points, always keeping its first and last. */
function thinEvenly(points: TripPoint[], max: number): TripPoint[] {
  if (points.length <= max) {
    return points;
  }
  if (max < 2) {
    return points.slice(points.length - max);
  }

  const stride = (points.length - 1) / (max - 1);
  const sampled: TripPoint[] = [];
  for (let i = 0; i < max; i++) {
    const index = Math.min(points.length - 1, Math.round(i * stride));
    const point = points[index];
    if (sampled[sampled.length - 1] !== point) {
      sampled.push(point);
    }
  }

  const last = points[points.length - 1];
  if (sampled[sampled.length - 1] !== last) {
    sampled[sampled.length - 1] = last;
  }
  return sampled;
}

/**
 * Keep the whole path shape, not only the latest samples.
 *
 * Points newer than `syncedThrough` have not reached the server yet, so they
 * are never thinned (the server must see the same trace the phone billed).
 * Only already-uploaded points are thinned to keep the persisted store small.
 */
export function appendRoutePoint(
  points: TripPoint[],
  next: TripPoint,
  syncedThrough = 0,
  max = MAX_JOB_ROUTE_POINTS,
): TripPoint[] {
  const merged = points.length === 0 ? [next] : [...points, next];
  if (merged.length <= max) {
    return merged;
  }

  const firstUnsynced = merged.findIndex(point => point.timestamp > syncedThrough);
  const synced = firstUnsynced < 0 ? merged : merged.slice(0, firstUnsynced);
  const unsynced = firstUnsynced < 0 ? [] : merged.slice(firstUnsynced);

  const keptUnsynced = thinEvenly(unsynced, MAX_UNSYNCED_ROUTE_POINTS);
  // Always keep the first synced point (route start) and the last one (the
  // anchor the next upload measures DistanceFromPrevious from).
  const syncedBudget = Math.max(Math.min(2, synced.length), max - keptUnsynced.length);
  return [...thinEvenly(synced, syncedBudget), ...keptUnsynced];
}

export function stopsFromOrders(orders: OrderListItem[]): JobStop[] {
  return orders.map((order, index) => ({
    invoiceNumber: order.InvoiceNumber,
    fiscalSpanId: order.FiscalSpanID,
    invoiceDate: order.InvoiceDate,
    buyerName: order.BuyerName,
    netAmount: order.NetAmount,
    billType: order.BillType,
    sequence: index + 1,
    status: index === 0 ? 'active' : 'pending',
    orderSource: order.orderSource ?? 'invoice',
    isPaid: order.isPaid === true,
  }));
}

export function activeStop(stops: JobStop[]): JobStop | undefined {
  return stops.find(stop => stop.status === 'active');
}

export function advanceJobStops(stops: JobStop[]): {
  stops: JobStop[];
  phase: JobPhase;
} {
  const currentIndex = stops.findIndex(stop => stop.status === 'active');
  if (currentIndex < 0) {
    const pending = stops.some(stop => stop.status === 'pending');
    return {stops, phase: pending ? 'delivering' : 'returning'};
  }

  const completedAt = new Date().toISOString();
  const next = stops.map((stop, index) =>
    index === currentIndex ? {...stop, status: 'completed' as const, completedAt} : stop,
  );
  const following = next.findIndex(stop => stop.status === 'pending');
  if (following >= 0) {
    next[following] = {...next[following], status: 'active'};
    return {stops: next, phase: 'delivering'};
  }
  return {stops: next, phase: 'returning'};
}

export type MoveDirection = 'up' | 'down' | 'first' | 'last';

/** Move one code within a list. Returns the same array when nothing moves. */
export function moveCode(codes: string[], code: string, direction: MoveDirection): string[] {
  const from = codes.indexOf(code);
  if (from < 0) {
    return codes;
  }
  const to =
    direction === 'up'
      ? from - 1
      : direction === 'down'
        ? from + 1
        : direction === 'first'
          ? 0
          : codes.length - 1;
  if (to < 0 || to >= codes.length || to === from) {
    return codes;
  }
  const next = codes.filter(item => item !== code);
  next.splice(to, 0, code);
  return next;
}

/**
 * Order `items` by the rider's chosen `codes`. Items the plan does not mention
 * (for example an order the shop added later) keep their place after them.
 */
export function applyPlannedOrder<T>(
  items: T[],
  keyOf: (item: T) => string,
  codes: string[] | null | undefined,
): T[] {
  if (!codes || codes.length === 0) {
    return items;
  }
  const rank = new Map(codes.map((code, index) => [code, index]));
  return items
    .map((item, index) => ({item, index, rank: rank.get(keyOf(item))}))
    .sort((a, b) => {
      const ra = a.rank ?? codes.length + a.index;
      const rb = b.rank ?? codes.length + b.index;
      return ra - rb;
    })
    .map(entry => entry.item);
}

/**
 * Re-order the stops still to deliver in a running job. Delivered stops stay
 * where they are; the first remaining stop becomes the active one.
 */
export function moveJobStop(
  stops: JobStop[],
  invoiceNumber: string,
  direction: MoveDirection,
): JobStop[] {
  const done = stops.filter(stop => stop.status === 'completed');
  const remaining = stops.filter(stop => stop.status !== 'completed');
  const codes = remaining.map(stop => stop.invoiceNumber);
  const moved = moveCode(codes, invoiceNumber, direction);
  if (moved === codes) {
    return stops;
  }
  const reordered = applyPlannedOrder(remaining, stop => stop.invoiceNumber, moved);
  return [
    ...done,
    ...reordered.map((stop, index) => ({
      ...stop,
      status: index === 0 ? ('active' as const) : ('pending' as const),
    })),
  ].map((stop, index) => ({...stop, sequence: index + 1}));
}

/**
 * Distance billed for the stop being delivered now: from the previous stop (or
 * the shop, for the first one) to here. Summed over a job's orders this gives
 * the job's delivery distance once, instead of re-counting earlier legs.
 */
export function stopLegKm(job: {billedMeters: number; legStartMeters?: number}): number {
  return Math.max(0, job.billedMeters - (job.legStartMeters ?? 0)) / 1000;
}
