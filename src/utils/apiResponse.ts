import type {OrderListItem, RiderVehicleRate, UserData} from '@/types/api';
import {toDeliveryStatus} from '@/utils/deliveryStatus';

type LooseRecord = Record<string, unknown>;

const asRecord = (value: unknown): LooseRecord | null =>
  value && typeof value === 'object' ? (value as LooseRecord) : null;

export const normalizeUserData = (raw: unknown): UserData | null => {
  const data = asRecord(raw);
  if (!data) return null;

  const token = String(
    data.Token ??
      data.token ??
      data.AccessToken ??
      data.accessToken ??
      '',
  ).trim();
  const riderCode = String(
    data.RiderCode ??
      data.riderCode ??
      data.RiderID ??
      data.riderID ??
      data.RiderId ??
      data.riderId ??
      '',
  ).trim();

  if (!token) return null;

  return {
    Token: token,
    RiderCode: riderCode,
    TrueName: String(data.TrueName ?? data.trueName ?? data.Name ?? 'Rider'),
    PrimaryPhone: String(data.PrimaryPhone ?? data.primaryPhone ?? ''),
    IsAdmin: Boolean(data.IsAdmin ?? data.isAdmin ?? false),
  };
};

export const normalizeOrderListItem = (raw: unknown): OrderListItem | null => {
  const data = asRecord(raw);
  if (!data) return null;

  const invoiceNumber = String(
    data.InvoiceNumber ??
      data.invoiceNumber ??
      data.InvoiceNo ??
      data.invoiceNo ??
      '',
  ).trim();
  if (!invoiceNumber) return null;

  const nestedBuyer = asRecord(data.Buyer) ?? asRecord(data.buyer);
  const buyerName = String(
    data.BuyerName ??
      data.buyerName ??
      data.CustomerName ??
      data.customerName ??
      data.PartyName ??
      data.partyName ??
      data.ClientName ??
      data.clientName ??
      nestedBuyer?.Name ??
      nestedBuyer?.name ??
      nestedBuyer?.TrueName ??
      '',
  ).trim();

  return {
    InvoiceNumber: invoiceNumber,
    InvoiceDate: String(data.InvoiceDate ?? data.invoiceDate ?? data.Date ?? ''),
    BuyerName: buyerName,
    NetAmount: Number(data.NetAmount ?? data.netAmount ?? data.Amount ?? 0),
    DeliveryStatus: toDeliveryStatus(
      data.DeliveryStatus ?? data.deliveryStatus ?? data.Status,
    ),
    BillType: Number(data.BillType ?? data.billType ?? 0),
    FiscalSpanID: String(
      data.FiscalSpanID ?? data.fiscalSpanID ?? data.FiscalSpanId ?? '',
    ),
  };
};

export const extractOrdersList = (response: unknown): OrderListItem[] => {
  const root = asRecord(response);
  if (!root) return [];

  const payload =
    root.Data ??
    root.data ??
    root.Results ??
    root.results ??
    root.Items ??
    root.items;

  if (Array.isArray(payload)) {
    return payload
      .map(normalizeOrderListItem)
      .filter((item): item is OrderListItem => item != null);
  }

  const nested = asRecord(payload);
  if (nested) {
    const nestedList =
      nested.Items ?? nested.items ?? nested.Data ?? nested.data;
    if (Array.isArray(nestedList)) {
      return nestedList
        .map(normalizeOrderListItem)
        .filter((item): item is OrderListItem => item != null);
    }
  }

  return [];
};

export const isUnauthorizedResponse = (response: unknown): boolean => {
  const root = asRecord(response);
  if (!root) return false;

  const message = String(root.message ?? root.ReturnMessage ?? '').toLowerCase();
  return message === 'unauthorized';
};

export const getApiErrorMessage = (error: unknown): string => {
  if (!error) return 'Something went wrong';

  if (typeof error === 'string') return error;

  const record = asRecord(error);
  if (record) {
    return String(
      record.message ??
        record.ReturnMessage ??
        record.error ??
        'Something went wrong',
    );
  }

  return 'Something went wrong';
};

/** Returns a vehicle rate only when the API supplies a positive per-km value. */
export const parseVehicleRate = (response: unknown): RiderVehicleRate | null => {
  const root = asRecord(response);
  if (!root) return null;

  if (root.IsSuccess === false || root.isSuccess === false) {
    return null;
  }

  const payload = asRecord(root.Data) ?? asRecord(root.data) ?? root;
  const rate = Number(
    payload.ratePerKm ?? payload.RatePerKm ?? payload.rate_per_km,
  );
  if (!Number.isFinite(rate) || rate <= 0) {
    return null;
  }

  return {
    truckCode: String(payload.truckCode ?? payload.TruckCode ?? ''),
    ratePerKm: rate,
    currency: String(payload.currency ?? payload.Currency ?? ''),
  };
};
