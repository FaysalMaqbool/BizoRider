import {
  noteServerDate,
  resetServerClock,
  serverClockSkewMs,
  toServerClock,
} from '@/utils/serverClock';

describe('server clock correction', () => {
  afterEach(resetServerClock);

  it('moves a phone time onto the server clock when the phone is hours off', () => {
    // Phone thinks it is 11:15 UTC; the server says 08:15 UTC.
    const phone = Date.parse('2026-12-07T11:15:42Z');
    noteServerDate('Mon, 07 Dec 2026 08:15:42 GMT', phone - 200, phone + 200);
    expect(serverClockSkewMs()).toBe(-3 * 3600_000);
    expect(toServerClock('2026-12-07T11:15:42.000Z')).toBe('2026-12-07T08:15:42.000Z');
  });

  it('ignores small differences and bad headers', () => {
    const phone = Date.parse('2026-12-07T08:15:42Z');
    noteServerDate('Mon, 07 Dec 2026 08:15:50 GMT', phone, phone);
    expect(serverClockSkewMs()).toBe(0);
    noteServerDate('not a date', phone, phone);
    noteServerDate(undefined, phone, phone);
    expect(toServerClock('2026-12-07T08:15:42.000Z')).toBe('2026-12-07T08:15:42.000Z');
  });
});
