import {api} from '@/features/api/apiSlice';
import {addNotification} from '@/features/notifications/notificationsSlice';
import i18n from '@/i18n';
import {
  enqueueUpdate,
  isInProgressUpdate,
  updateFailed,
  updateOrderCode,
  updateSent,
  type OrderUpdate,
} from './outboxSlice';
import {DeliveryStatus} from '@/utils/deliveryStatus';

type AppStore = typeof import('@/store').store;

function getStore(): AppStore {
  const {store} = require('@/store') as typeof import('@/store');
  return store;
}

export type SubmitResult = 'sent' | 'queued';

/** Server refused the update (4xx other than auth/timeout); retrying will not help. */
export class UpdateRejectedError extends Error {}

function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = Number((error as {status: unknown}).status);
    return Number.isFinite(status) ? status : undefined;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as {message: unknown}).message ?? '');
  }
  return String(error ?? '');
}

/**
 * No response (offline, DNS, timeout), a server error, rate limiting, or an
 * expired session: keep the update and try again later.
 */
export function isRetriable(error: unknown): boolean {
  const status = errorStatus(error);
  return (
    status == null || status >= 500 || status === 401 || status === 408 || status === 429
  );
}

async function send(update: OrderUpdate, token: string): Promise<void> {
  const store = getStore();
  const request =
    update.kind === 'resStatus'
      ? store.dispatch(
          api.endpoints.updateResOrderStatus.initiate({
            token,
            orderCode: update.orderCode,
            fiscalSpanId: update.fiscalSpanId,
            status: update.status,
            riderJobId: update.riderJobId,
            deliveredOn: update.deliveredOn,
            isPaid: update.isPaid,
          }),
        )
      : update.kind === 'invoiceStatus'
        ? store.dispatch(
            api.endpoints.updateOrderStatus.initiate({
              token,
              invoiceNumber: update.invoiceNumber,
              fiscalSpanId: update.fiscalSpanId,
              status: update.status,
              storeCode: update.storeCode,
            }),
          )
        : store.dispatch(
            api.endpoints.updateResOrderDistance.initiate({
              token,
              orderCode: update.orderCode,
              totalDistanceKm: update.totalDistanceKm,
            }),
          );
  try {
    await request.unwrap();
  } finally {
    request.reset();
  }
}

/**
 * Send an order update now, or queue it when the phone is offline or the
 * server is unreachable. Updates for an order that already has queued
 * updates go to the back of the queue so they reach the server in order.
 * Throws UpdateRejectedError when the server refuses it outright.
 */
export async function submitOrderUpdate(update: OrderUpdate): Promise<SubmitResult> {
  const store = getStore();
  const {auth, outbox} = store.getState();
  const riderCode = auth.user?.RiderCode ?? '';
  const token = auth.token;
  const code = updateOrderCode(update);
  const waiting = outbox.items.some(item => updateOrderCode(item) === code);

  if (!token || waiting) {
    store.dispatch(enqueueUpdate(update, riderCode));
    if (token) {
      void flushOutbox();
    }
    return 'queued';
  }

  try {
    await send(update, token);
    return 'sent';
  } catch (error) {
    if (isRetriable(error)) {
      store.dispatch(enqueueUpdate(update, riderCode));
      return 'queued';
    }
    const reason = errorMessage(error) || '-';
    store.dispatch(
      addNotification({
        orderId: code,
        buyerName: '',
        message: i18n.t('queuedUpdateRejected', {order: code, reason}),
      }),
    );
    throw new UpdateRejectedError(reason);
  }
}

/**
 * Tell the server a started job's orders are on their way. Always queued, so a
 * delivery tapped right after the start can never reach the server first and
 * then be overwritten by In Progress.
 */
export function markOrdersInProgress(
  orders: {orderCode: string; fiscalSpanId?: string}[],
  riderJobId: string | null,
): Promise<void> {
  const store = getStore();
  const riderCode = store.getState().auth.user?.RiderCode ?? '';
  for (const order of orders) {
    store.dispatch(
      enqueueUpdate(
        {kind: 'resStatus', ...order, status: DeliveryStatus.InProgress, riderJobId},
        riderCode,
      ),
    );
  }
  return flushOutbox();
}

let flushing: Promise<void> | null = null;

/**
 * Send queued updates oldest first, deliveries before In Progress notices.
 * Stops at the first one that still cannot be sent.
 */
export function flushOutbox(): Promise<void> {
  if (!flushing) {
    flushing = drain().finally(() => {
      flushing = null;
    });
  }
  return flushing;
}

async function drain(): Promise<void> {
  const store = getStore();
  for (;;) {
    const {auth, outbox} = store.getState();
    const token = auth.token;
    const riderCode = auth.user?.RiderCode ?? '';
    const mine = outbox.items.filter(item => item.riderCode === riderCode);
    const next = mine.find(item => !isInProgressUpdate(item)) ?? mine[0];
    if (!token || !riderCode || !next) {
      return;
    }
    if (!isInProgressUpdate(next)) {
      // The order is already delivered; a late In Progress would reopen it.
      for (const item of mine) {
        if (isInProgressUpdate(item) && updateOrderCode(item) === updateOrderCode(next)) {
          store.dispatch(updateSent(item.id));
        }
      }
    }
    try {
      await send(next, token);
      store.dispatch(updateSent(next.id));
    } catch (error) {
      if (isRetriable(error)) {
        store.dispatch(updateFailed({id: next.id, error: errorMessage(error)}));
        return;
      }
      // The server will never accept this one; drop it and tell the rider.
      store.dispatch(updateSent(next.id));
      if (isInProgressUpdate(next)) {
        // Nothing for the rider to act on: the delivery itself is unaffected.
        continue;
      }
      store.dispatch(
        addNotification({
          orderId: updateOrderCode(next),
          buyerName: '',
          message: i18n.t('queuedUpdateRejected', {
            order: updateOrderCode(next),
            reason: errorMessage(error) || '-',
          }),
        }),
      );
    }
  }
}
