import {parseRiderHomeDashboard} from '@/utils/riderApi';

// Shape returned by GET /Rider/GetDashboard on the dev server.
const response = {
  IsSuccess: true,
  ReturnMessage: 'Success',
  Data: {
    PendingOrders: 0,
    CompletedOrders: 4,
    TodayEarning: 250.5,
    RecentActivity: [
      {
        OrderCode: 'FAO-0000227',
        CustomerName: 'Guest',
        Address: '',
        DeliveryStatus: 0,
        PaymentMode: 'Cash On Delivery',
        OrderDate: '20261110',
        OrderTime: '21:58:00',
        OrderedOn: null,
        NetAmount: 1050,
      },
    ],
  },
  StatusCode: null,
  Total: 0,
};

describe('Rider/GetDashboard', () => {
  it('reads counts, earnings and recent activity', () => {
    expect(parseRiderHomeDashboard(response)).toEqual({
      pending: 0,
      completed: 4,
      todayEarning: 250.5,
      recent: [
        {
          InvoiceNumber: 'FAO-0000227',
          InvoiceDate: '2026-11-10T21:58:00',
          BuyerName: 'Guest',
          NetAmount: 1050,
          DeliveryStatus: 1,
          BillType: 0,
          FiscalSpanID: '0',
          orderSource: 'restaurant',
        },
      ],
    });
  });

  it('keeps a real zero but leaves missing figures empty', () => {
    const empty = parseRiderHomeDashboard({IsSuccess: true, Data: {TodayEarning: 0}});
    expect(empty).toEqual({pending: null, completed: null, todayEarning: 0, recent: []});
  });

  it('returns null when the server refuses or sends no data', () => {
    expect(parseRiderHomeDashboard({IsSuccess: false, Data: null})).toBeNull();
    expect(parseRiderHomeDashboard({message: 'Unauthorized'})).toBeNull();
    expect(parseRiderHomeDashboard('')).toBeNull();
  });
});
