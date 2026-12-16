/**
 * Keeps track of how far the phone clock is from the server clock.
 *
 * Riders' phones are sometimes set to the wrong time zone with the clock
 * adjusted by hand so it "looks right". The phone then reports instants that
 * are hours off (a job started at 08:15 UTC was sent as 11:15 UTC). Every API
 * response carries the server's `Date` header, so the difference can be
 * measured and removed from times the app sends.
 */

/** Below this the difference is network delay / rounding, not a wrong clock. */
const MIN_SKEW_MS = 30_000;

let skewMs = 0;

/** Server time minus phone time, in ms (0 when the clocks agree). */
export function serverClockSkewMs(): number {
  return skewMs;
}

/**
 * Record the server clock from a response `Date` header.
 * `sentAt` / `receivedAt` are phone times (Date.now()) around the request.
 */
export function noteServerDate(
  dateHeader: unknown,
  sentAt: number,
  receivedAt: number,
): void {
  if (typeof dateHeader !== 'string' || !dateHeader) {
    return;
  }
  const serverMs = Date.parse(dateHeader);
  if (!Number.isFinite(serverMs)) {
    return;
  }
  const diff = serverMs - (sentAt + receivedAt) / 2;
  skewMs = Math.abs(diff) >= MIN_SKEW_MS ? diff : 0;
}

/** Convert a phone-clock ISO time to the real (server) time. */
export function toServerClock(value: string): string {
  if (!skewMs || !value) {
    return value;
  }
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms + skewMs).toISOString() : value;
}

/** Test helper. */
export function resetServerClock(): void {
  skewMs = 0;
}
