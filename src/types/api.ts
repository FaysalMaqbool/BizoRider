import type {DeliveryStatus} from '@/utils/deliveryStatus';

export interface UserData {
  Token: string;
  RiderCode: string;
  TrueName: string;
  PrimaryPhone: string;
  IsAdmin: boolean;
}

export interface AuthResponse {
  IsSuccess: boolean;
  ReturnMessage?: string;
  Data: UserData | null;
}

export interface DomainCheckResponse {
  IsSuccess?: boolean;
  isSuccess?: boolean;
  ReturnMessage?: string;
  message?: string;
}

export interface OrderListItem {
  InvoiceNumber: string;
  InvoiceDate: string;
  BuyerName: string;
  NetAmount: number;
  DeliveryStatus: DeliveryStatus;
  BillType: number;
  FiscalSpanID: string;
  /** Invoice list vs restaurant order list. Defaults to invoice. */
  orderSource?: 'invoice' | 'restaurant';
  isPaid?: boolean;
  /** Filled from the rider job when the order detail API leaves them out. */
  paymentName?: string;
  riderName?: string;
  storeName?: string;
}

export interface ProductItem {
  ProductName: string;
  ProductBarCode?: string;
  QTY: number;
  UOMName: string;
  NetPrice: number;
}

export interface GeneralBillDetails {
  InvoiceDate: string;
  /** Restaurant orders only. */
  IsPaid?: boolean;
  PaymentTypeName: string;
  RiderName: string;
  StoreName: string;
  GoDownName: string;
  DeliveryStatus: DeliveryStatus;
  BillType: number;
  Phone: string;
  BuyerName: string;
  BillingAddress: string;
  RecordTimeStampFormatted: string;
  StoreCode: string;
}

export interface OrderAggregate {
  GrandAmount: number;
  AddCharges_9NetAmount: number;
  GlobalTaxAmount: number;
  GlobalDiscountAmount: number;
  NetAmount: number;
}

export interface OrderDetail {
  GeneralbillDetails: GeneralBillDetails;
  products: ProductItem[];
  aggregate: OrderAggregate;
}

export interface ApiListResponse<T> {
  Data: T | null;
  message?: string;
  IsSuccess?: boolean;
}

export interface ApiError {
  message?: string;
  ReturnMessage?: string;
}

export interface RiderVehicleRate {
  truckCode: string;
  ratePerKm: number;
  currency: string;
}

export interface DeliveryTripPayload {
  invoiceNumber: string;
  riderCode: string;
  startedAt: string;
  endedAt: string;
  billedDistanceKm: number;
  rawDistanceKm: number;
  fuelAmount: number | null;
  sampleCount: number;
}

/** Body for POST /RiderJob/StartJob. */
export interface StartRiderJobPayload {
  RiderJobId?: string | null;
  RiderCode?: string | null;
  StartedOn?: string | null;
  StartLatitude?: string | null;
  StartLongitude?: string | null;
  TerminalGuid?: string | null;
}

/** Body for POST /RiderTracking/Save. */
export interface RiderTrackingPayload {
  TrackingId: number;
  RiderJobId: string | number;
  RiderId: string;
  Latitude: string;
  Longitude: string;
  RecordedOn: string;
  Speed?: number | null;
  Accuracy?: number | null;
  DistanceFromPrevious?: number | null;
  IsInserting: boolean;
}
