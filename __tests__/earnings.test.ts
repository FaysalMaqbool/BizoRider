import {
  computeEarningsSummary,
  filterOrdersByPeriod,
  formatCurrency,
} from '@/utils/earnings';
import {formatDistanceKm} from '@/utils/openMaps';
import type {OrderListItem} from '@/types/api';

const makeOrder = (overrides: Partial<OrderListItem>): OrderListItem => ({
  InvoiceNumber: 'INV-1',
  InvoiceDate: '2026-07-31',
  BuyerName: 'Buyer',
  NetAmount: 1000,
  DeliveryStatus: 3,
  BillType: 1,
  FiscalSpanID: 'FS1',
  ...overrides,
});

describe('earnings utils', () => {
  it('computes earnings summary from completed orders', () => {
    const orders = [
      makeOrder({NetAmount: 1000}),
      makeOrder({InvoiceNumber: 'INV-2', NetAmount: 2000}),
    ];
    const summary = computeEarningsSummary(orders);
    expect(summary.deliveryCount).toBe(2);
    expect(summary.totalValue).toBe(3000);
    expect(summary.estimatedEarnings).toBe(150);
  });

  it('filters orders by today period', () => {
    const today = new Date().toISOString().slice(0, 10);
    const orders = [
      makeOrder({InvoiceDate: today, DeliveryStatus: 3}),
      makeOrder({InvoiceDate: '2020-01-01', DeliveryStatus: 3}),
    ];
    const filtered = filterOrdersByPeriod(orders, 'today');
    expect(filtered).toHaveLength(1);
  });

  it('formats currency', () => {
    expect(formatCurrency(1234.5)).toBe('1,234.5');
  });
});

describe('distance formatting', () => {
  it('formats meters under 1km', () => {
    expect(formatDistanceKm(450)).toBe('450 m');
  });

  it('formats kilometers', () => {
    expect(formatDistanceKm(2500)).toBe('2.5 km');
  });
});
