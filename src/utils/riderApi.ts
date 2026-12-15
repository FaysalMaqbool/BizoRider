import type {OrderListItem} from '@/types/api';
import type {TripPoint} from '@/utils/tripDistance';
import {toDeliveryStatus} from '@/utils/deliveryStatus';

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

/**
 * The server sends double.MinValue (-1.797e308) for a coordinate it does not
 * have; anything outside the valid range is treated as missing.
 */
function coordinateOrNull(value: unknown, limit: 90 | 180): number | null {
  const parsed = numberOrNull(value);
  return parsed != null && Math.abs(parsed) <= limit ? parsed : null;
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
  /** Orders attached to the job (SelectAllByRider `DeliveredOrders`). */
  orders: RiderJobOrder[];
}

export interface RiderJobOrder {
  orderCode: string;
  amount: number;
  isPaid: boolean;
  /** Server status, lower-cased: pending, delivered, failed, ... */
  status: string;
  /** ISO-ish delivered time; empty when not delivered or a placeholder date. */
  deliveredOn: string;
  customerName: string;
  /** Order placed time as `YYYY-MM-DDTHH:mm:ss`, built from OrderDate + OrderTime. */
  orderedAt: string;
  /** From the order row, else the job: the order detail API leaves these out. */
  paymentName?: string;
  riderName?: string;
  storeName?: string;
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

/** Home screen summary from Rider/GetDashboard. */
export interface RiderDashboard {
  pending: number | null;
  completed: number | null;
  todayEarning: number | null;
  recent: OrderListItem[];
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

/** Placeholder dates such as 0001-01-01 or 2002-xx-xx mean "not set". */
function booleanOrUndefined(value: unknown): boolean | undefined {
  if (value === true || value === 'true' || value === 1) return true;
  if (value === false || value === 'false' || value === 0) return false;
  return undefined;
}

function realDate(value: unknown): string {
  const raw = text(value);
  const year = Number(raw.match(/^(\d{4})-/)?.[1] ?? raw.match(/\/(\d{4})/)?.[1]);
  return raw && Number.isFinite(year) && year >= 2010 ? raw : '';
}

/**
 * Rider job times come back in UTC without an offset (2026-12-05T17:30:56).
 * Mark them as UTC so they are not read as device-local time, and drop
 * placeholder dates (0001-01-01) so "not set" stays empty.
 */
function serverUtcTime(value: unknown): string {
  const raw = realDate(value);
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(raw) ? `${raw}Z` : raw;
}

function orderedAt(dateValue: unknown, timeValue: unknown): string {
  const date = text(dateValue);
  const time = text(timeValue);
  const compact = date.match(/^(\d{4})(\d{2})(\d{2})$/);
  const day = compact ? `${compact[1]}-${compact[2]}-${compact[3]}` : date;
  if (!day) {
    return '';
  }
  return /^\d{1,2}:\d{2}/.test(time) ? `${day}T${time}` : day;
}

export function parseRiderJobOrders(
  value: unknown,
  job: {riderName?: string; storeName?: string} = {},
): RiderJobOrder[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((raw): RiderJobOrder | null => {
      const row = asRecord(raw);
      const orderCode = text(row?.OrderCode ?? row?.orderCode);
      if (!row || !orderCode) {
        return null;
      }
      const paid = row.IsPaid ?? row.isPaid;
      return {
        orderCode,
        amount: numberOrNull(row.OrderAmount ?? row.orderAmount) ?? 0,
        isPaid: paid === true || paid === 'true' || paid === 1,
        status: text(row.OrderStatus ?? row.orderStatus).toLowerCase(),
        deliveredOn: realDate(row.DeliveredOn ?? row.deliveredOn),
        customerName: text(row.CustomerName ?? row.customerName),
        orderedAt: orderedAt(
          row.OrderDate ?? row.orderDate,
          row.OrderTime ?? row.orderTime,
        ),
        paymentName:
          text(row.PaymentTypeName ?? row.PaymentName ?? row.PaymentMode) || undefined,
        riderName: text(row.RiderName) || job.riderName || undefined,
        storeName: text(row.GoDownName ?? row.StoreName) || job.storeName || undefined,
      };
    })
    .filter((order): order is RiderJobOrder => order != null);
}

/** Navigation params for the order detail screen from a job's order row. */
export function riderJobOrderToListItem(order: RiderJobOrder): OrderListItem {
  return {
    InvoiceNumber: order.orderCode,
    InvoiceDate: order.orderedAt,
    BuyerName: order.customerName || order.orderCode,
    NetAmount: order.amount,
    DeliveryStatus: toDeliveryStatus(order.status),
    BillType: 0,
    FiscalSpanID: '0',
    orderSource: 'restaurant',
    isPaid: order.isPaid,
    paymentName: order.paymentName,
    riderName: order.riderName,
    storeName: order.storeName,
  };
}

/**
 * True when the server already has the job as finished: it has a completion or
 * return time, or its remarks say so. Remarks alone are not enough, since some
 * servers leave them at "Dispatched" after completion.
 */
export function isServerJobFinished(
  job: Pick<ServerRiderJob, 'completedOn' | 'returnedAt' | 'remarks'>,
): boolean {
  return Boolean(
    job.completedOn.trim() ||
      job.returnedAt.trim() ||
      /returned|completed|delivered|cancel/i.test(job.remarks),
  );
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
      const orders = parseRiderJobOrders(
        row.DeliveredOrders ?? row.deliveredOrders ?? row.Orders ?? row.orders,
        {
          riderName: text(row.RiderName ?? row.riderName) || undefined,
          storeName:
            text(row.GoDownName ?? row.goDownName ?? row.StoreName ?? row.storeName) ||
            undefined,
        },
      );
      const listed = text(row.OrderCodes ?? row.orderCodes)
        .split(/[,|]/)
        .map(code => code.trim())
        .filter(Boolean);
      const codes = listed.length > 0 ? listed : orders.map(order => order.orderCode);
      return {
        riderJobId,
        riderCode: text(row.RiderCode ?? row.riderCode ?? row.RiderId ?? row.riderId),
        startedOn: serverUtcTime(row.StartedOn ?? row.startedOn),
        completedOn: serverUtcTime(row.CompletedOn ?? row.completedOn),
        startLatitude: coordinateOrNull(row.StartLatitude ?? row.startLatitude, 90),
        startLongitude: coordinateOrNull(row.StartLongitude ?? row.startLongitude, 180),
        endLatitude: coordinateOrNull(row.EndLatitude ?? row.endLatitude, 90),
        endLongitude: coordinateOrNull(row.EndLongitude ?? row.endLongitude, 180),
        actualDistanceKm: numberOrNull(row.ActualDistance ?? row.actualDistance) ?? 0,
        durationMs: minutes * 60_000,
        mileageRate: numberOrNull(row.MileageRate ?? row.mileageRate),
        mileageAmount: numberOrNull(row.MileageAmount ?? row.mileageAmount),
        orderCodes: codes,
        remarks: text(row.Remarks ?? row.remarks),
        notes: text(row.Notes ?? row.notes),
        createdOn: serverUtcTime(row.CreatedOn ?? row.createdOn),
        recordTimeStamp: serverUtcTime(row.RecordTimeStamp ?? row.recordTimeStamp),
        returnedAt: serverUtcTime(row.ReturnedAt ?? row.returnedAt),
        zoneId: text(row.ZoneId ?? row.zoneId),
        terminalGuid: text(row.TerminalGuid ?? row.terminalGuid),
        durationMinutes: minutes,
        estimatedDistanceKm: numberOrNull(row.EstimatedDistance ?? row.estimatedDistance),
        orders,
      };
    })
    .filter((job): job is ServerRiderJob => job != null);
}

/**
 * Total number of jobs on the server for SelectAllByRider. The API puts it on
 * every row (`Total`); the root `Total` is currently always 0.
 */
export function parseRiderJobsTotal(response: unknown): number | null {
  const first = asRecord(listFromPayload(payloadOf(response))[0]);
  const fromRow = numberOrNull(first?.Total ?? first?.total);
  if (fromRow != null && fromRow > 0) {
    return fromRow;
  }
  const root = asRecord(response);
  const fromRoot = numberOrNull(root?.Total ?? root?.total);
  return fromRoot != null && fromRoot > 0 ? fromRoot : null;
}

export function parseTrackingPoints(response: unknown): ServerTrackingPoint[] {
  return listFromPayload(payloadOf(response))
    .map(raw => {
      const row = asRecord(raw);
      if (!row) {
        return null;
      }
      const latitude = coordinateOrNull(row.Latitude ?? row.latitude, 90);
      const longitude = coordinateOrNull(row.Longitude ?? row.longitude, 180);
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

/** Rider/GetDashboard. Null when the server sent no dashboard data. */
export function parseRiderHomeDashboard(response: unknown): RiderDashboard | null {
  const root = asRecord(response);
  const data = asRecord(root?.Data);
  if (!data || root?.IsSuccess === false) {
    return null;
  }
  const rows = Array.isArray(data.RecentActivity) ? data.RecentActivity : [];
  return {
    pending: numberOrNull(data.PendingOrders),
    completed: numberOrNull(data.CompletedOrders),
    todayEarning: numberOrNull(data.TodayEarning),
    recent: rows
      .map((raw): OrderListItem | null => {
        const row = asRecord(raw);
        const orderCode = text(row?.OrderCode);
        if (!row || !orderCode) {
          return null;
        }
        return {
          InvoiceNumber: orderCode,
          InvoiceDate: realDate(row.OrderedOn) || orderedAt(row.OrderDate, row.OrderTime),
          BuyerName: text(row.CustomerName),
          NetAmount: numberOrNull(row.NetAmount) ?? 0,
          DeliveryStatus: toDeliveryStatus(row.DeliveryStatus),
          BillType: 0,
          FiscalSpanID: '0',
          orderSource: 'restaurant',
        };
      })
      .filter((item): item is OrderListItem => item != null),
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
  return {
    InvoiceNumber: orderCode,
    InvoiceDate: text(data.OrderTime ?? data.orderTime ?? data.RecordTimeStamp),
    BuyerName: text(data.CustomerName ?? data.customerName) || 'Customer',
    NetAmount: Number(data.DeliveryCharges ?? data.deliveryCharges ?? 0),
    DeliveryStatus: toDeliveryStatus(
      data.DeliveryStatus ?? data.deliveryStatus,
      data.StatusName ?? data.statusName,
      data.Status ?? data.status,
    ),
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
    UOMName: text(row.UOMName ?? row.uomName ?? row.UnitName ?? row.unitName),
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
  const deliveryCharges =
    numberOrNull(header.DeliveryCharges ?? header.deliveryCharges) ?? 0;
  const discount = numberOrNull(header.GlobalDiscountAmount) ?? 0;
  const serverNet = numberOrNull(
    header.NetAmount ?? header.netAmount ?? header.TotalAmount ?? header.totalAmount,
  );
  return {
    GeneralbillDetails: {
      InvoiceDate: fallback.InvoiceDate,
      PaymentTypeName: text(
        header.PaymentName ?? header.paymentName ?? header.PaymentMode ?? header.paymentMode,
      ),
      RiderName: text(header.RiderName ?? header.riderName),
      IsPaid: booleanOrUndefined(header.IsPaid ?? header.isPaid),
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
      AddCharges_9NetAmount: deliveryCharges,
      GlobalTaxAmount: 0,
      GlobalDiscountAmount: discount,
      // Products alone miss the delivery charge and discount; the list amount
      // (fallback) already includes them.
      NetAmount:
        serverNet || (net ? net + deliveryCharges - discount : fallback.NetAmount),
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
