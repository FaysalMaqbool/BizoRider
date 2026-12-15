import {useEffect} from 'react';
import {useGetRiderJobsQuery} from '@/features/api/apiSlice';
import {assignedJobFinished} from '@/features/job/jobSlice';
import {useAppDispatch, useAppSelector} from '@/store/hooks';
import {isServerJobFinished} from '@/utils/riderApi';

/**
 * The "new job" notice is kept on the phone. If the job was finished elsewhere
 * (another device, an older app session, the shop), the notice would stay
 * forever. Ask the server about the assigned job and drop it once finished.
 */
export function useClearFinishedAssignment(): void {
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.token);
  const riderCode = useAppSelector(state => state.auth.user?.RiderCode ?? '');
  const assignedJobId = useAppSelector(state => state.job.assignedJobId);
  const activeJobId = useAppSelector(state => state.job.active?.serverJobId ?? null);
  const skip = !token || !riderCode || !assignedJobId || activeJobId === assignedJobId;

  const {currentData} = useGetRiderJobsQuery(
    {token: token ?? '', riderCode, riderJobId: assignedJobId ?? '', skip: 1, next: 1},
    {skip, refetchOnMountOrArgChange: true, refetchOnFocus: true},
  );

  useEffect(() => {
    if (skip || !assignedJobId) {
      return;
    }
    const job = currentData?.find(item => item.riderJobId === assignedJobId);
    if (job && isServerJobFinished(job)) {
      dispatch(assignedJobFinished(assignedJobId));
    }
  }, [assignedJobId, currentData, dispatch, skip]);
}
