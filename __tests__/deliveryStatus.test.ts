import {
  DeliveryStatus,
  isOpenStatus,
  toDeliveryStatus,
  upgradeSavedStatuses,
} from '@/utils/deliveryStatus';
import {normalizeRestaurantOrder} from '@/utils/riderApi';
import {normalizeOrderListItem} from '@/utils/apiResponse';

describe('DeliveryStatusEnum', () => {
  it('matches the server numbers', () => {
    expect([1, '2', 3, '4'].map(value => toDeliveryStatus(value))).toEqual([
      DeliveryStatus.Pending,
      DeliveryStatus.InProgress,
      DeliveryStatus.Completed,
      DeliveryStatus.Cancelled,
    ]);
  });

  it('treats 0 and missing as pending', () => {
    for (const value of [0, '', null, undefined]) {
      expect(toDeliveryStatus(value)).toBe(DeliveryStatus.Pending);
    }
  });

  it('reads status names', () => {
    expect(toDeliveryStatus('Delivered')).toBe(DeliveryStatus.Completed);
    expect(toDeliveryStatus('In Progress')).toBe(DeliveryStatus.InProgress);
    expect(toDeliveryStatus('failed')).toBe(DeliveryStatus.Cancelled);
    expect(toDeliveryStatus('Out for delivery')).toBe(DeliveryStatus.InProgress);
    expect(toDeliveryStatus('Undelivered')).toBe(DeliveryStatus.Pending);
  });

  it('keeps in-progress orders open', () => {
    expect([1, 2, 3, 4].map(isOpenStatus)).toEqual([true, true, false, false]);
  });

  it('is used for both order lists', () => {
    const restaurant = (Status: number) =>
      normalizeRestaurantOrder({OrderCode: 'A', Status})?.DeliveryStatus;
    const invoice = (status: number) =>
      normalizeOrderListItem({InvoiceNumber: 'A', DeliveryStatus: status})?.DeliveryStatus;
    expect([0, 1, 2, 3, 4].map(restaurant)).toEqual([1, 1, 2, 3, 4]);
    expect([0, 1, 2, 3, 4].map(invoice)).toEqual([1, 1, 2, 3, 4]);
  });
});

describe('statuses saved by older app versions', () => {
  it('sends a delivery queued before the update as Completed', () => {
    const upgraded = upgradeSavedStatuses({
      delivery: {active: {order: {DeliveryStatus: 0}}},
      outbox: {
        items: [
          {kind: 'resStatus', status: 1},
          {kind: 'invoiceStatus', status: '1'},
          {kind: 'resDistance', totalDistanceKm: 2},
        ],
      },
    });
    expect(upgraded.delivery.active.order.DeliveryStatus).toBe(DeliveryStatus.Pending);
    expect(upgraded.outbox.items).toEqual([
      {kind: 'resStatus', status: DeliveryStatus.Completed},
      {kind: 'invoiceStatus', status: DeliveryStatus.Completed},
      {kind: 'resDistance', totalDistanceKm: 2},
    ]);
  });
});
