import type {OrderListItem} from '@/types/api';
import {riderJobOrderToListItem, type RiderJobOrder} from '@/utils/riderApi';
import {DeliveryStatus, isCompletedStatus} from '@/utils/deliveryStatus';

export type EarningsPeriod = 'today' | 'week' | 'month';

export function getPeriodStart(period: EarningsPeriod, now = new Date()): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === 'week') {
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
  } else if (period === 'month') {
    start.setDate(1);
  }

  return start;
}

export function parseOrderDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Delivered orders from the rider's jobs (SelectAllByRider `DeliveredOrders`),
 * once each, dated by when they were delivered (order time when unknown).
 */
export function deliveredJobOrders(jobs: {orders: RiderJobOrder[]}[]): OrderListItem[] {
  const seen = new Set<string>();
  const result: OrderListItem[] = [];
  for (const job of jobs) {
    for (const order of job.orders) {
      if (!isCompletedStatus(order.status) || seen.has(order.orderCode)) {
        continue;
      }
      seen.add(order.orderCode);
      result.push({
        ...riderJobOrderToListItem(order),
        InvoiceDate: order.deliveredOn || order.orderedAt,
      });
    }
  }
  return result;
}

export function filterOrdersByPeriod(
  orders: OrderListItem[],
  period: EarningsPeriod,
  now = new Date(),
): OrderListItem[] {
  const start = getPeriodStart(period, now);
  return orders.filter(o => {
    if (o.DeliveryStatus !== DeliveryStatus.Completed) return false;
    const date = parseOrderDate(o.InvoiceDate);
    return date != null && date >= start;
  });
}

export interface EarningsSummary {
  deliveryCount: number;
  totalValue: number;
  estimatedEarnings: number;
}

// TODO: replace with RiderEarnings API when available
export function computeEarningsSummary(
  orders: OrderListItem[],
): EarningsSummary {
  const deliveryCount = orders.length;
  const totalValue = orders.reduce((sum, o) => sum + (Number(o.NetAmount) || 0), 0);
  const estimatedEarnings = orders.reduce((sum, o) => {
    const amount = Number(o.NetAmount) || 0;
    return sum + amount * 0.05;
  }, 0);

  return {deliveryCount, totalValue, estimatedEarnings};
}

export function formatCurrency(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function getDailyTotals(
  orders: OrderListItem[],
  days = 7,
): {label: string; count: number; amount: number}[] {
  const result: {label: string; count: number; amount: number}[] = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now);
    day.setDate(day.getDate() - i);
    day.setHours(0, 0, 0, 0);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);

    const dayOrders = orders.filter(o => {
      const d = parseOrderDate(o.InvoiceDate);
      return d != null && d >= day && d < next && o.DeliveryStatus === DeliveryStatus.Completed;
    });

    result.push({
      label: day.toLocaleDateString(undefined, {weekday: 'short'}),
      count: dayOrders.length,
      amount: dayOrders.reduce((s, o) => s + (Number(o.NetAmount) || 0), 0),
    });
  }

  return result;
}
