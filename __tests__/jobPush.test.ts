import {jobIdFromPush} from '@/utils/notifications';

type Request = Parameters<typeof jobIdFromPush>[0];

const request = (data: Record<string, unknown>, remoteData?: Record<string, unknown>) =>
  ({
    identifier: 'n1',
    content: {title: 'New job', body: '', data},
    trigger: remoteData ? {type: 'push', remoteMessage: {data: remoteData}} : null,
  }) as unknown as Request;

describe('jobIdFromPush', () => {
  it('reads the job id from notification data', () => {
    expect(jobIdFromPush(request({type: 'RiderJobAssigned', jobId: 'J-42'}))).toBe('J-42');
  });

  it('reads FCM data when Android showed the push while the app was closed', () => {
    expect(jobIdFromPush(request({}, {type: 'RiderJobAssigned', riderJobId: ' J-7 '}))).toBe(
      'J-7',
    );
  });

  it('ignores other notifications', () => {
    expect(jobIdFromPush(request({orderId: 'A1'}))).toBeNull();
    expect(jobIdFromPush(request({type: 'RiderJobAssigned'}))).toBeNull();
  });
});
