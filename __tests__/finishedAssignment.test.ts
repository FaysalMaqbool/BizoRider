import reducer, {
  assignedJobFinished,
  jobAssigned,
} from '@/features/job/jobSlice';
import {isServerJobFinished} from '@/utils/riderApi';

const fresh = () => reducer(undefined, {type: '@@init'});

describe('finished assigned job', () => {
  it('knows a job is finished from its times or remarks', () => {
    const job = {completedOn: '', returnedAt: '', remarks: 'Dispatched'};
    expect(isServerJobFinished(job)).toBe(false);
    expect(isServerJobFinished({...job, remarks: 'Returned'})).toBe(true);
    expect(isServerJobFinished({...job, completedOn: '2026-12-07T10:46:59Z'})).toBe(true);
    expect(isServerJobFinished({...job, returnedAt: '2026-12-07T10:46:59Z'})).toBe(true);
  });

  it('drops the notice and assignment for that job only', () => {
    let state = reducer(fresh(), jobAssigned({jobId: 'T261207-08'}));
    expect(state.assignedJobId).toBe('T261207-08');
    expect(state.assignmentNotice).toEqual({jobId: 'T261207-08'});

    state = reducer(state, assignedJobFinished('T261207-07'));
    expect(state.assignedJobId).toBe('T261207-08');

    state = reducer(state, assignedJobFinished('T261207-08'));
    expect(state.assignedJobId).toBeNull();
    expect(state.assignmentNotice).toBeNull();
  });
});
