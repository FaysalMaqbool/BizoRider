/** The server's DeliveryStatusEnum. Use it for every order status read or sent. */
export enum DeliveryStatus {
  Pending = 1,
  InProgress = 2,
  Completed = 3,
  Cancelled = 4,
}

/** A status number (3, "3") or name ("Delivered"), or null when it is neither. */
export function readDeliveryStatus(value: unknown): DeliveryStatus | null {
  const raw = String(value ?? '').trim().toLowerCase();
  if (/^[1-4]$/.test(raw)) {
    return Number(raw) as DeliveryStatus;
  }
  if (/fail|cancel|reject/.test(raw)) {
    return DeliveryStatus.Cancelled;
  }
  if (/in.?progress|out for delivery/.test(raw)) {
    return DeliveryStatus.InProgress;
  }
  // Whole words only: "undelivered" and "incomplete" are not completed.
  if (/\b(deliver(ed)?|completed?|closed)\b/.test(raw)) {
    return DeliveryStatus.Completed;
  }
  if (/\bpending\b/.test(raw)) {
    return DeliveryStatus.Pending;
  }
  return null;
}

/**
 * The first recognised status. The server sends 0 (not in the enum) for orders
 * whose status was never set, so anything unrecognised is Pending.
 */
export function toDeliveryStatus(...values: unknown[]): DeliveryStatus {
  for (const value of values) {
    const status = readDeliveryStatus(value);
    if (status != null) {
      return status;
    }
  }
  return DeliveryStatus.Pending;
}

export function isCompletedStatus(value: unknown): boolean {
  return readDeliveryStatus(value) === DeliveryStatus.Completed;
}

/** Pending or in progress: the rider still has to deliver it. */
export function isOpenStatus(value: unknown): boolean {
  const status = toDeliveryStatus(value);
  return status === DeliveryStatus.Pending || status === DeliveryStatus.InProgress;
}

const LEGACY_STATUS: Record<string, DeliveryStatus> = {
  '0': DeliveryStatus.Pending,
  '1': DeliveryStatus.Completed,
  '2': DeliveryStatus.Cancelled,
};

interface SavedStatuses {
  delivery?: {active?: {order?: {DeliveryStatus?: unknown}} | null};
  outbox?: {items?: {kind: string; status?: unknown}[]};
}

/**
 * Older app versions saved 0 = pending, 1 = completed, 2 = cancelled. Without
 * this, a delivery queued offline before the update would be sent as Pending.
 */
export function upgradeSavedStatuses<T extends object>(state: T): T {
  const saved = state as T & SavedStatuses;
  const next = {...saved};
  const active = saved.delivery?.active;
  if (active?.order) {
    const status = LEGACY_STATUS[String(active.order.DeliveryStatus)] ?? DeliveryStatus.Pending;
    next.delivery = {
      ...saved.delivery,
      active: {...active, order: {...active.order, DeliveryStatus: status}},
    };
  }
  if (saved.outbox?.items) {
    next.outbox = {
      ...saved.outbox,
      items: saved.outbox.items.map(item =>
        item.kind === 'resStatus' || item.kind === 'invoiceStatus'
          ? {...item, status: LEGACY_STATUS[String(item.status)] ?? item.status}
          : item,
      ),
    };
  }
  return next;
}
