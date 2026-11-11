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
    haversineDistanceKm(
      point.latitude,
      point.longitude,
      shop.latitude,
      shop.longitude,
    ) * 1000
  );
}

export function isInsidePremises(
  point: {latitude: number; longitude: number},
  shop: ShopPremises,
): boolean {
  return distanceToShopMeters(point, shop) <= shop.radiusMeters;
}

/** Keep the whole path shape, not only the latest samples. */
export function appendRoutePoint(
  points: TripPoint[],
  next: TripPoint,
  max = MAX_JOB_ROUTE_POINTS,
): TripPoint[] {
  const merged = points.length === 0 ? [next] : [...points, next];
  if (merged.length <= max) {
    return merged;
  }

  const stride = (merged.length - 1) / (max - 1);
  const sampled: TripPoint[] = [];
  for (let i = 0; i < max; i++) {
    const index = Math.min(merged.length - 1, Math.round(i * stride));
    const point = merged[index];
    const prev = sampled[sampled.length - 1];
    if (
      !prev ||
      prev.timestamp !== point.timestamp ||
      prev.latitude !== point.latitude ||
      prev.longitude !== point.longitude
    ) {
      sampled.push(point);
    }
  }

  const last = merged[merged.length - 1];
  if (sampled[sampled.length - 1] !== last) {
    sampled[sampled.length - 1] = last;
  }
  return sampled;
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
    index === currentIndex
      ? {...stop, status: 'completed' as const, completedAt}
      : stop,
  );
  const following = next.findIndex(stop => stop.status === 'pending');
  if (following >= 0) {
    next[following] = {...next[following], status: 'active'};
    return {stops: next, phase: 'delivering'};
  }
  return {stops: next, phase: 'returning'};
}
