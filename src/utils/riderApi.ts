import type {OrderListItem} from '@/types/api';
import type {TripPoint} from '@/utils/tripDistance';

type LooseRecord = Record<string, unknown>;

const asRecord = (value: unknown): LooseRecord | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as LooseRecord)
    : null;

export function payloadOf(response: unknown): unknown {
  const root = asRecord(response);
  if (!root) {
    return response;
  }
  if ('Data' in root || 'data' in root) {
    return root.Data ?? root.data;
  }
  return response;
}

export function listFromPayload(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  const record = asRecord(payload);
  if (!record) {
    return [];
  }
  const nested =
    record.Items ??
    record.items ??
    record.Data ??
    record.data ??
    record.Results ??
    record.results;
  return Array.isArray(nested) ? nested : [];
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function text(value: unknown): string {
  return value == null ? '' : String(value).trim();
}

export interface ServerRiderJob {
  riderJobId: string;
  riderCode: string;
  startedOn: string;
  completedOn: string;
  startLatitude: number | null;
  startLongitude: number | null;
  endLatitude: number | null;
  endLongitude: number | null;
  /** Swagger ActualDistance, treated as kilometres. */
  actualDistanceKm: number;
  durationMs: number;
  mileageRate: number | null;
  mileageAmount: number | null;
  orderCodes: string[];
  remarks: string;
  notes: string;
  createdOn: string;
  recordTimeStamp: string;
  returnedAt: string;
  zoneId: string;
  terminalGuid: string;
  durationMinutes: number;
  estimatedDistanceKm: number | null;
}

export interface ServerTrackingPoint extends TripPoint {
  distanceFromPreviousKm: number | null;
}

export interface OrderSequenceItem {
  orderCode: string;
  sequence: number;
  amount: number;
  status: string;
  isPaid: boolean;
  customerName: string;
  phone: string;
  paymentName: string;
  address: string;
  deliveredOn: string;
  createdOn: string;
}

export interface RiderDashboardCounts {
  pending: number;
  completed: number;
}

export function extractSavedJobId(response: unknown): string | null {
  const root = asRecord(response);
  if (root && (root.IsSuccess === false || root.isSuccess === false)) {
    return null;
  }

  const payload = payloadOf(response);
  const candidates = Array.isArray(payload) ? payload : [payload];
  for (const item of candidates) {
    if (typeof item === 'string' && item.trim()) {
      return item.trim();
    }
    if (typeof item === 'number' && item > 0) {
      return String(item);
    }
    const record = asRecord(item);
    const id = text(record?.RiderJobId ?? record?.riderJobId);
    if (id) {
      return id;
    }
  }
  return null;
}

/** Job id from the RiderJobAssigned hub payload, which may be the job or a notify wrapper. */
export function parseAssignedJob(
  payload: unknown,
): {jobId: string; orderCodes: string[]} | null {
  if (typeof payload === 'string' && payload.trim()) {
    return {jobId: payload.trim(), orderCodes: []};
  }
  if (typeof payload === 'number' && Number.isFinite(payload) && payload > 0) {
    return {jobId: String(payload), orderCodes: []};
  }

  const root = asRecord(payload);
  if (!root) {
    return null;
  }
  const nested = asRecord(root.Job ?? root.job);
  const job = nested ?? root;
  const jobId = text(
    job.RiderJobId ?? job.riderJobId ?? root.RiderJobId ?? root.riderJobId,
  );
  if (!jobId) {
    return null;
  }
  const orderCodes = text(job.OrderCodes ?? job.orderCodes)
    .split(',')
    .map(code => code.trim())
    .filter(Boolean);
  return {jobId, orderCodes};
}

export function parseRiderJobs(response: unknown): ServerRiderJob[] {
  const rows = listFromPayload(payloadOf(response));
  const single = asRecord(payloadOf(response));
  const source =
    rows.length > 0
      ? rows
      : single && (single.RiderJobId != null || single.riderJobId != null)
        ? [single]
        : [];

  return source
    .map(raw => {
      const row = asRecord(raw);
      if (!row) {
        return null;
      }
      const riderJobId = text(row.RiderJobId ?? row.riderJobId);
      if (!riderJobId) {
        return null;
      }
      const minutesRaw = numberOrNull(row.DurationMinutes ?? row.durationMinutes);
      const minutes = minutesRaw != null && minutesRaw >= 0 ? minutesRaw : 0;
      const codes = text(row.OrderCodes ?? row.orderCodes)
        .split(/[,|]/)
        .map(code => code.trim())
        .filter(Boolean);
      return {
        riderJobId,
        riderCode: text(row.RiderCode ?? row.riderCode ?? row.RiderId ?? row.riderId),
        startedOn: text(row.StartedOn ?? row.startedOn),
        completedOn: text(row.CompletedOn ?? row.completedOn),
        startLatitude: numberOrNull(row.StartLatitude ?? row.startLatitude),
        startLongitude: numberOrNull(row.StartLongitude ?? row.startLongitude),
        endLatitude: numberOrNull(row.EndLatitude ?? row.endLatitude),
        endLongitude: numberOrNull(row.EndLongitude ?? row.endLongitude),
        actualDistanceKm: numberOrNull(row.ActualDistance ?? row.actualDistance) ?? 0,
        durationMs: minutes * 60_000,
        mileageRate: numberOrNull(row.MileageRate ?? row.mileageRate),
        mileageAmount: numberOrNull(row.MileageAmount ?? row.mileageAmount),
        orderCodes: codes,
        remarks: text(row.Remarks ?? row.remarks),
        notes: text(row.Notes ?? row.notes),
        createdOn: text(row.CreatedOn ?? row.createdOn),
        recordTimeStamp: text(row.RecordTimeStamp ?? row.recordTimeStamp),
        returnedAt: text(row.ReturnedAt ?? row.returnedAt),
        zoneId: text(row.ZoneId ?? row.zoneId),
        terminalGuid: text(row.TerminalGuid ?? row.terminalGuid),
        durationMinutes: minutes,
        estimatedDistanceKm: numberOrNull(row.EstimatedDistance ?? row.estimatedDistance),
      };
    })
    .filter((job): job is ServerRiderJob => job != null);
}

export function parseTrackingPoints(response: unknown): ServerTrackingPoint[] {
  return listFromPayload(payloadOf(response))
    .map(raw => {
      const row = asRecord(raw);
      if (!row) {
        return null;
      }
      const latitude = numberOrNull(row.Latitude ?? row.latitude);
      const longitude = numberOrNull(row.Longitude ?? row.longitude);
      if (latitude == null || longitude == null) {
        return null;
      }
      const recorded = text(row.RecordedOn ?? row.recordedOn);
      const timestamp = recorded ? new Date(recorded).getTime() : 0;
      return {
        latitude,
        longitude,
        timestamp: Number.isFinite(timestamp) ? timestamp : 0,
        distanceFromPreviousKm: numberOrNull(
          row.DistanceFromPrevious ?? row.distanceFromPrevious,
        ),
      };
    })
    .filter((point): point is ServerTrackingPoint => point != null)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function paymentRequiresCollection(
  paymentName: string | undefined,
  isPaid?: boolean,
): boolean {
  if (isPaid === true) {
    return false;
  }
  const name = (paymentName ?? '').trim().toLowerCase();
  const unpaid = /cod|cash on delivery|unpaid|collect|^cash$/.test(name);
  const prepaid =
    /paid|card|online|wallet|prepaid|visa|master/.test(name) && !unpaid;
  if (prepaid) {
    return false;
  }
  return true;
}

export function parseOrderSequence(response: unknown): OrderSequenceItem[] {
  const payload = payloadOf(response);
  if (typeof payload === 'string') {
    return payload
      .split(/[,|]/)
      .map(code => code.trim())
      .filter(Boolean)
      .map((orderCode, index) => ({
        orderCode,
        sequence: index + 1,
        amount: 0,
        status: '',
        isPaid: false,
        customerName: '',
        phone: '',
        paymentName: '',
        address: '',
        deliveredOn: '',
        createdOn: '',
      }));
  }

  return listFromPayload(payload)
    .map((raw, index) => {
      const row = asRecord(raw);
      if (!row) {
        return null;
      }
      const orderCode = text(
        row.OrderCode ??
          row.orderCode ??
          row.InvoiceNumber ??
          row.invoiceNumber,
      );
      if (!orderCode) {
        return null;
      }
      const sequence =
        numberOrNull(row.Sequence ?? row.sequence ?? row.SerialNumber ?? row.RowIndex) ??
        index + 1;
      return {
        orderCode,
        sequence,
        amount: numberOrNull(row.Amount ?? row.amount) ?? 0,
        status: text(row.Status ?? row.status),
        isPaid: row.IsPaid === true || row.isPaid === true,
        customerName: text(
          row.CustomerName ?? row.customerName ?? row.BuyerName ?? row.buyerName,
        ),
        phone: text(row.Phone ?? row.phone),
        paymentName: text(row.PaymentName ?? row.paymentName ?? row.PaymentMode ?? row.paymentMode),
        address: text(row.Address ?? row.address ?? row.BillingAddress),
        deliveredOn: text(row.DeliveredOn ?? row.deliveredOn),
        createdOn: text(row.CreatedOn ?? row.createdOn),
      };
    })
    .filter((item): item is OrderSequenceItem => item != null)
    .sort((a, b) => a.sequence - b.sequence);
}

export function parseRiderDashboard(response: unknown): RiderDashboardCounts | null {
  const root = asRecord(payloadOf(response)) ?? asRecord(response);
  if (!root) {
    return null;
  }
  const pending = numberOrNull(
    root.Pending ??
      root.pending ??
      root.PendingCount ??
      root.pendingCount ??
      root.PendingOrders ??
      root.pendingOrders,
  );
  const completed = numberOrNull(
    root.Completed ??
      root.completed ??
      root.CompletedCount ??
      root.completedCount ??
      root.Delivered ??
      root.delivered ??
      root.CompletedOrders,
  );
  if (pending == null && completed == null) {
    return null;
  }
  return {
    pending: pending ?? 0,
    completed: completed ?? 0,
  };
}

export function normalizeRestaurantOrder(raw: unknown): OrderListItem | null {
  const data = asRecord(raw);
  if (!data) {
    return null;
  }
  const orderCode = text(data.OrderCode ?? data.orderCode);
  if (!orderCode) {
    return null;
  }
  const statusName = text(data.StatusName ?? data.statusName).toLowerCase();
  const statusNumber = numberOrNull(data.Status ?? data.status) ?? 0;
  const delivered =
    statusNumber === 1 ||
    /deliver|complete|closed/.test(statusName);
  return {
    InvoiceNumber: orderCode,
    InvoiceDate: text(data.OrderTime ?? data.orderTime ?? data.RecordTimeStamp),
    BuyerName: text(data.CustomerName ?? data.customerName) || 'Customer',
    NetAmount: Number(data.DeliveryCharges ?? data.deliveryCharges ?? 0),
    DeliveryStatus: delivered ? 1 : 0,
    BillType: numberOrNull(data.OrderType ?? data.orderType) ?? 0,
    FiscalSpanID: text(data.FiscalSpanID ?? data.fiscalSpanId),
    orderSource: 'restaurant',
  };
}

export function mergeOrders(
  invoices: OrderListItem[],
  restaurant: OrderListItem[],
): OrderListItem[] {
  const seen = new Set(invoices.map(order => order.InvoiceNumber));
  return [
    ...invoices,
    ...restaurant.filter(order => !seen.has(order.InvoiceNumber)),
  ];
}

function lineItemsFrom(record: LooseRecord): LooseRecord[] {
  const nested =
    record.ResOrderDetailList ??
    record.resOrderDetailList ??
    record.OrderDetailList ??
    record.orderDetailList ??
    record.OrderDetails ??
    record.orderDetails ??
    record.Details ??
    record.details ??
    record.Items ??
    record.items ??
    record.Products ??
    record.products;
  if (!Array.isArray(nested)) {
    return [];
  }
  return nested.map(asRecord).filter((row): row is LooseRecord => row != null);
}

function coerceJson(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return value;
  }
  try {
    return coerceJson(JSON.parse(trimmed));
  } catch {
    return value;
  }
}

function unwrapPayload(response: unknown): unknown {
  let current = coerceJson(response);
  for (let depth = 0; depth < 4; depth += 1) {
    const record = asRecord(current);
    if (!record) {
      break;
    }
    const next =
      record.Data ??
      record.data ??
      record.Result ??
      record.result ??
      record.ReturnObject ??
      record.returnObject ??
      record.Payload ??
      record.payload ??
      record.Value ??
      record.value;
    if (next == null) {
      break;
    }
    current = coerceJson(next);
  }
  return current;
}

function walkRecords(value: unknown, visit: (row: LooseRecord) => void) {
  const seen = new WeakSet<object>();
  const queue: unknown[] = [value];
  let guard = 0;
  while (queue.length > 0 && guard < 400) {
    guard += 1;
    const current = coerceJson(queue.shift());
    if (!current || typeof current !== 'object') {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }
    const record = current as LooseRecord;
    visit(record);
    Object.values(record).forEach(child => {
      if (child && typeof child === 'object') {
        queue.push(child);
      }
    });
  }
}

function orderCodeOf(row: LooseRecord): string {
  return text(row.OrderCode ?? row.orderCode ?? row.InvoiceNumber ?? row.invoiceNumber).toUpperCase();
}

export function findRestaurantOrder(response: unknown, orderCode: string): unknown {
  const wanted = orderCode.trim().toUpperCase();
  const matches: LooseRecord[] = [];
  walkRecords(unwrapPayload(response), row => {
    if (orderCodeOf(row) === wanted) {
      matches.push(row);
    }
  });
  return (
    matches.find(
      row =>
        lineItemsFrom(row).length > 0 ||
        text(row.Address ?? row.address ?? row.Phone ?? row.phone ?? row.CustomerName ?? row.customerName),
    ) ??
    matches[0] ??
    null
  );
}

export function restaurantDetailIsUseful(
  order: import('@/types/api').OrderDetail | null,
  orderCode: string,
): boolean {
  if (!order) {
    return false;
  }
  const bill = order.GeneralbillDetails;
  const buyer = text(bill?.BuyerName);
  return Boolean(
    order.products?.length ||
      bill?.BillingAddress ||
      bill?.Phone ||
      bill?.PaymentTypeName ||
      (buyer && buyer.toUpperCase() !== orderCode.trim().toUpperCase()),
  );
}

function toProduct(row: LooseRecord) {
  return {
    ProductName: text(row.ProductName ?? row.productName),
    ProductBarCode: text(row.ProductBarCode ?? row.productBarCode) || undefined,
    QTY: numberOrNull(row.Quantity ?? row.QTY ?? row.quantity) ?? 0,
    UOMName: text(row.UOMName ?? row.uomName),
    NetPrice: numberOrNull(row.Price ?? row.NetPrice ?? row.price) ?? 0,
  };
}

export function restaurantDetailToOrder(
  response: unknown,
  fallback: OrderListItem,
): import('@/types/api').OrderDetail | null {
  const wanted = fallback.InvoiceNumber.trim().toUpperCase();
  const records: LooseRecord[] = [];
  walkRecords(unwrapPayload(response), row => records.push(row));
  if (records.length === 0) {
    return null;
  }
  const header =
    records.find(
      row =>
        orderCodeOf(row) === wanted &&
        text(row.CustomerName ?? row.customerName ?? row.Phone ?? row.phone ?? row.Address ?? row.address),
    ) ??
    records.find(row => orderCodeOf(row) === wanted) ??
    records.find(row =>
      text(row.CustomerName ?? row.customerName ?? row.Phone ?? row.phone ?? row.Address ?? row.address),
    ) ??
    records[0];
  const nested = lineItemsFrom(header);
  const productRows =
    nested.length > 0
      ? nested
      : records.filter(row => {
          const name = text(row.ProductName ?? row.productName);
          if (!name) {
            return false;
          }
          const code = orderCodeOf(row);
          return !code || code === wanted;
        });
  const products = productRows.map(toProduct).filter(item => item.ProductName);
  const net = products.reduce((sum, item) => sum + item.NetPrice * item.QTY, 0);
  return {
    GeneralbillDetails: {
      InvoiceDate: fallback.InvoiceDate,
      PaymentTypeName: text(
        header.PaymentName ?? header.paymentName ?? header.PaymentMode ?? header.paymentMode,
      ),
      RiderName: text(header.RiderName ?? header.riderName),
      StoreName: text(
        header.StoreName ?? header.storeName ?? header.AreaName ?? header.areaName,
      ),
      GoDownName: '',
      DeliveryStatus: fallback.DeliveryStatus,
      BillType: fallback.BillType,
      Phone: text(header.Phone ?? header.phone),
      BuyerName:
        text(header.CustomerName ?? header.customerName ?? header.BuyerName ?? header.buyerName) ||
        fallback.BuyerName,
      BillingAddress: text(
        header.Address ?? header.address ?? header.BillingAddress ?? header.billingAddress,
      ),
      RecordTimeStampFormatted: text(header.RecordTimeStamp),
      StoreCode: '',
    },
    products,
    aggregate: {
      GrandAmount: net || fallback.NetAmount,
      AddCharges_9NetAmount:
        numberOrNull(header.DeliveryCharges ?? header.deliveryCharges) ?? 0,
      GlobalTaxAmount: 0,
      GlobalDiscountAmount: numberOrNull(header.GlobalDiscountAmount) ?? 0,
      NetAmount: net || fallback.NetAmount,
    },
  };
}

export function resolveRestaurantOrder(
  detailResponse: unknown,
  listResponse: unknown,
  fallback: OrderListItem,
): import('@/types/api').OrderDetail | null {
  const fromDetail = restaurantDetailToOrder(detailResponse, fallback);
  if (restaurantDetailIsUseful(fromDetail, fallback.InvoiceNumber)) {
    return fromDetail;
  }
  const row = findRestaurantOrder(listResponse, fallback.InvoiceNumber);
  const fromList = restaurantDetailToOrder(row ?? listResponse, fallback);
  if (restaurantDetailIsUseful(fromList, fallback.InvoiceNumber)) {
    return fromList;
  }
  return fromDetail ?? fromList;
}
