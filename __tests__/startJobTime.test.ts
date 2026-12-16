import {formatUtcClock} from '@/features/api/apiSlice';
import {parseRiderJobs} from '@/utils/riderApi';

describe('job times', () => {
  it('sends the StartJob time as a UTC clock time with no zone', () => {
    expect(formatUtcClock('2026-12-05T17:27:17.456Z')).toBe('2026-12-05T17:27:17');
    expect(formatUtcClock('2026-12-05T22:27:17+05:00')).toBe('2026-12-05T17:27:17');
    expect(formatUtcClock('not a date')).toBe('not a date');
  });

  it('reads server job times as UTC and drops placeholder dates', () => {
    const [job] = parseRiderJobs({
      Data: [
        {
          RiderJobId: 'T261205-02',
          StartedOn: '2026-12-05T17:27:17',
          CompletedOn: '2026-12-05T17:30:56',
          ReturnedAt: '0001-01-01T00:00:00',
          RecordTimeStamp: '2026-12-05T13:09:30',
        },
      ],
    });
    expect(new Date(job.startedOn).toISOString()).toBe('2026-12-05T17:27:17.000Z');
    expect(new Date(job.completedOn).toISOString()).toBe('2026-12-05T17:30:56.000Z');
    expect(job.returnedAt).toBe('');
    expect(new Date(job.recordTimeStamp).toISOString()).toBe('2026-12-05T13:09:30.000Z');
  });
});
