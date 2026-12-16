import {cashSummary} from '@/utils/cashToCollect';
import type {RiderJobOrder} from '@/utils/riderApi';

const order = (patch: Partial<RiderJobOrder>): RiderJobOrder => ({
  orderCode: 'FAO-1',
  amount: 1000,
  isPaid: false,
  status: 'pending',
  deliveredOn: '',
  customerName: 'Guest',
  orderedAt: '',
  ...patch,
});

describe('cashSummary', () => {
  it('splits unpaid orders into to-collect and collected', () => {
    expect(
      cashSummary([
        order({orderCode: 'A', amount: 174, status: 'pending'}),
        order({orderCode: 'B', amount: 1740, status: 'delivered'}),
        order({orderCode: 'C', amount: 1000, status: 'delivered', isPaid: true}),
        order({orderCode: 'D', amount: 1899, status: 'failed'}),
      ]),
    ).toEqual({
      toCollect: {amount: 174, count: 1},
      collected: {amount: 1740, count: 1},
    });
  });

  it('counts a reassigned order once, from the newest job', () => {
    expect(
      cashSummary([
        order({orderCode: 'APO-122', amount: 1899, status: 'delivered', isPaid: true}),
        order({orderCode: 'APO-122', amount: 1899, status: 'failed'}),
        order({orderCode: 'APO-122', amount: 1899, status: 'pending'}),
      ]),
    ).toEqual({
      toCollect: {amount: 0, count: 0},
      collected: {amount: 0, count: 0},
    });
  });
});

describe('deliveredJobOrders', () => {
  it('keeps delivered orders once, dated by delivery time', () => {
    const {deliveredJobOrders, filterOrdersByPeriod} = require('@/utils/earnings');
    const base = {amount: 500, isPaid: false, customerName: 'A', orderedAt: '2026-11-20T15:41:00'};
    const orders = deliveredJobOrders([
      {orders: [
        {...base, orderCode: 'T1', status: 'delivered', deliveredOn: '2026-11-25T10:00:00'},
        {...base, orderCode: 'T2', status: 'pending', deliveredOn: ''},
      ]},
      {orders: [{...base, orderCode: 'T1', status: 'delivered', deliveredOn: '2026-11-24T10:00:00'}]},
    ]);
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({InvoiceNumber: 'T1', NetAmount: 500, DeliveryStatus: 3});
    expect(filterOrdersByPeriod(orders, 'today', new Date('2026-11-25T18:00:00'))).toHaveLength(1);
  });
});
