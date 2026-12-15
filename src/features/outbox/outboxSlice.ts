import {createSlice, nanoid, type PayloadAction} from '@reduxjs/toolkit';
import {DeliveryStatus} from '@/utils/deliveryStatus';

/** Restaurant order status (RiderDelivery/UpdateResOrderRiderDeliveryStatus). */
export interface ResStatusUpdate {
  kind: 'resStatus';
  orderCode: string;
  fiscalSpanId?: string;
  status: DeliveryStatus;
  riderJobId?: string | null;
  /** ISO time the rider tapped, so a late sync still records the real delivery time. */
  deliveredOn?: string | null;
  isPaid?: boolean;
}

/** Invoice order status (RiderDelivery/UpdateRiderDeliveryStatus). */
export interface InvoiceStatusUpdate {
  kind: 'invoiceStatus';
  invoiceNumber: string;
  fiscalSpanId: string;
  status: DeliveryStatus;
  storeCode: string;
}

/** Billed distance for a restaurant order (RiderDelivery/UpdateResOrderCoverDistance). */
export interface ResDistanceUpdate {
  kind: 'resDistance';
  orderCode: string;
  totalDistanceKm: number;
}

export type OrderUpdate = ResStatusUpdate | InvoiceStatusUpdate | ResDistanceUpdate;

export type OutboxItem = OrderUpdate & {
  id: string;
  /** Rider who made the change; only that rider's session sends it. */
  riderCode: string;
  createdAt: string;
  attempts: number;
  lastError: string | null;
};

export interface OutboxState {
  items: OutboxItem[];
}

const initialState: OutboxState = {items: []};

export function updateOrderCode(update: OrderUpdate): string {
  return update.kind === 'invoiceStatus' ? update.invoiceNumber : update.orderCode;
}

/** "Out with the rider" notices: useful to the shop, but never worth holding up a delivery. */
export function isInProgressUpdate(update: OrderUpdate): boolean {
  return update.kind !== 'resDistance' && update.status === DeliveryStatus.InProgress;
}

const outboxSlice = createSlice({
  name: 'outbox',
  initialState,
  reducers: {
    enqueueUpdate: {
      reducer: (state, action: PayloadAction<OutboxItem>) => {
        state.items.push(action.payload);
      },
      prepare: (update: OrderUpdate, riderCode: string) => ({
        payload: {
          ...update,
          id: nanoid(),
          riderCode,
          createdAt: new Date().toISOString(),
          attempts: 0,
          lastError: null,
        } as OutboxItem,
      }),
    },
    updateSent: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter(item => item.id !== action.payload);
    },
    updateFailed: (state, action: PayloadAction<{id: string; error: string}>) => {
      const item = state.items.find(entry => entry.id === action.payload.id);
      if (item) {
        item.attempts += 1;
        item.lastError = action.payload.error;
      }
    },
  },
  // Not cleared on logout: queued updates are real deliveries and must still
  // reach the server when the same rider signs in again.
});

export const {enqueueUpdate, updateSent, updateFailed} = outboxSlice.actions;
export default outboxSlice.reducer;
