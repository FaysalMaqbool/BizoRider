import type {RiderJobOrder} from '@/utils/riderApi';
import {DeliveryStatus, toDeliveryStatus} from '@/utils/deliveryStatus';

export interface CashTotal {
  amount: number;
  count: number;
}

export interface CashSummary {
  /** Unpaid orders not delivered yet: cash the rider still has to collect. */
  toCollect: CashTotal;
  /** Unpaid orders already delivered: cash on delivery the rider hands to the shop. */
  collected: CashTotal;
}

/**
 * Cash totals across one or more jobs' orders. Failed or cancelled orders go
 * back to the shop, so no cash is owed on them. An order code that shows up in
 * several jobs (reassigned after a failed attempt) is counted once, using its
 * first occurrence, so pass the newest jobs first.
 */
export function cashSummary(orders: RiderJobOrder[]): CashSummary {
  const seen = new Set<string>();
  const toCollect = {amount: 0, count: 0};
  const collected = {amount: 0, count: 0};
  for (const order of orders) {
    if (seen.has(order.orderCode)) {
      continue;
    }
    seen.add(order.orderCode);
    const status = toDeliveryStatus(order.status);
    if (order.isPaid || order.amount <= 0 || status === DeliveryStatus.Cancelled) {
      continue;
    }
    const bucket = status === DeliveryStatus.Completed ? collected : toCollect;
    bucket.amount += order.amount;
    bucket.count += 1;
  }
  return {toCollect, collected};
}
