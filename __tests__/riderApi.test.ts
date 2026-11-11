import {
  extractSavedJobId,
  mergeOrders,
  normalizeRestaurantOrder,
  parseAssignedJob,
  parseOrderSequence,
  parseRiderDashboard,
  parseRiderJobs,
  parseTrackingPoints,
  resolveRestaurantOrder,
  restaurantDetailToOrder,
} from '@/utils/riderApi';
import type {OrderListItem} from '@/types/api';

const invoice: OrderListItem = {
  InvoiceNumber: 'INV-1',
  InvoiceDate: '2026-10-05',
  BuyerName: 'Ada',
  NetAmount: 10,
  DeliveryStatus: 0,
  BillType: 1,
  FiscalSpanID: '1',
};

describe('rider job API parsing', () => {
  it('reads a saved job id from the standard envelope', () => {
    expect(extractSavedJobId({IsSuccess: true, Data: {RiderJobId: 42}})).toBe('42');
    expect(extractSavedJobId({IsSuccess: true, Data: {RiderJobId: 'job-9'}})).toBe('job-9');
    expect(extractSavedJobId({IsSuccess: false, Data: {RiderJobId: 42}})).toBeNull();
    expect(extractSavedJobId({IsSuccess: true, Data: null})).toBeNull();
  });

  it('reads a job id from the assignment notification', () => {
    expect(parseAssignedJob({RiderJobId: 'job-9', OrderCodes: 'A, B'})).toEqual({
      jobId: 'job-9',
      orderCodes: ['A', 'B'],
    });
    expect(
      parseAssignedJob({
        CompanyId: 1,
        RiderCode: 'R1',
        Job: {RiderJobId: 'job-3', OrderCodes: 'C'},
      }),
    ).toEqual({jobId: 'job-3', orderCodes: ['C']});
  });

  it('maps job and tracking rows', () => {
    const jobs = parseRiderJobs({
      Data: [
        {
          RiderJobId: '7',
          RiderCode: 'R1',
          StartedOn: '2026-10-05T10:00:00Z',
          CompletedOn: '2026-10-05T10:40:00Z',
          ActualDistance: 4.2,
          DurationMinutes: 40,
          OrderCodes: 'A,B',
          Remarks: 'Completed when the bike returned to the shop',
          TerminalGuid: 'term-1',
        },
      ],
    });
    expect(jobs[0].riderJobId).toBe('7');
    expect(jobs[0].orderCodes).toEqual(['A', 'B']);
    expect(jobs[0].actualDistanceKm).toBe(4.2);
    expect(jobs[0].durationMs).toBe(40 * 60_000);
    expect(jobs[0].terminalGuid).toBe('term-1');

    const points = parseTrackingPoints({
      Data: [
        {Latitude: '24.7', Longitude: '46.6', RecordedOn: '2026-10-05T10:05:00Z'},
        {Latitude: '24.8', Longitude: '46.7', RecordedOn: '2026-10-05T10:01:00Z'},
      ],
    });
    expect(points).toHaveLength(2);
    expect(points[0].latitude).toBe(24.8);
  });

  it('reads order sequence and dashboard counts', () => {
    expect(
      parseOrderSequence({
        IsSuccess: true,
        Data: [
          {
            Id: 12,
            RiderJobId: 'T261007-02',
            OrderCode: 'FAO-0000129',
            Sequence: 1,
            Amount: 1050,
            IsPaid: false,
            Status: 'pending',
          },
        ],
      }),
    ).toEqual([
      {
        orderCode: 'FAO-0000129',
        sequence: 1,
        amount: 1050,
        status: 'pending',
        isPaid: false,
        customerName: '',
        phone: '',
        paymentName: '',
        address: '',
        deliveredOn: '',
        createdOn: '',
      },
    ]);

    expect(
      parseOrderSequence({
        Data: [{OrderCode: 'B', Sequence: 2}, {OrderCode: 'A', Sequence: 1}],
      }).map(item => item.orderCode),
    ).toEqual(['A', 'B']);

    expect(parseRiderDashboard({Data: {PendingCount: 3, CompletedCount: 1}})).toEqual({
      pending: 3,
      completed: 1,
    });
  });

  it('merges restaurant orders without duplicating invoice numbers', () => {
    const restaurant = normalizeRestaurantOrder({
      OrderCode: 'RES-9',
      CustomerName: 'Sam',
      StatusName: 'Delivered',
      OrderTime: '2026-10-05T09:00:00',
    });
    expect(restaurant?.orderSource).toBe('restaurant');
    expect(restaurant?.DeliveryStatus).toBe(1);
    const duplicate = normalizeRestaurantOrder({OrderCode: 'INV-1', CustomerName: 'Other'});
    expect(mergeOrders([invoice], [restaurant!, duplicate!])).toEqual([
      invoice,
      restaurant,
    ]);
  });

  it('reads customer fields and nested restaurant order lines', () => {
    const detail = restaurantDetailToOrder(
      {
        IsSuccess: true,
        Data: {
          CustomerName: 'Guest',
          Phone: '03001234567',
          Address: 'Street 4',
          PaymentName: 'COD',
          ResOrderDetailList: [
            {ProductName: 'Burger', Quantity: 2, Price: 500, UOMName: 'Plate'},
          ],
        },
      },
      invoice,
    );
    expect(detail?.GeneralbillDetails.BuyerName).toBe('Guest');
    expect(detail?.GeneralbillDetails.Phone).toBe('03001234567');
    expect(detail?.GeneralbillDetails.BillingAddress).toBe('Street 4');
    expect(
      resolveRestaurantOrder(
        {Data: null},
        {
          Data: [
            {OrderCode: 'OTHER', CustomerName: 'Wrong', Address: 'No'},
            {
              OrderCode: 'FAO-0000143',
              CustomerName: 'Ali',
              Phone: '03001111111',
              Address: 'Block B',
              PaymentName: 'Cash',
              ResOrderDetailList: [{ProductName: 'Pizza', Quantity: 1, Price: 210}],
            },
          ],
        },
        {...invoice, InvoiceNumber: 'FAO-0000143', BuyerName: 'FAO-0000143'},
      )?.GeneralbillDetails.BillingAddress,
    ).toBe('Block B');

    expect(detail?.products).toEqual([
      {
        ProductName: 'Burger',
        ProductBarCode: undefined,
        QTY: 2,
        UOMName: 'Plate',
        NetPrice: 500,
      },
    ]);
  });
});
