import {createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList} from '@/types/navigation';
import type {OrderListItem} from '@/types/api';
import {store} from '@/store';
import {api} from '@/features/api/apiSlice';
import {jobAssigned, selectJobToStart} from '@/features/job/jobSlice';
import {addNotification} from '@/features/notifications/notificationsSlice';
import i18n from '@/i18n';
import {isOpenStatus} from '@/utils/deliveryStatus';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

function findOrderInCache(orderId: string): OrderListItem | undefined {
  const state = store.getState();
  const {token, user, cultureCode} = state.auth;
  const riderCode = user?.RiderCode ?? '';

  if (!token || !riderCode) {
    return undefined;
  }

  const cached = api.endpoints.getResOrders.select({
    token,
    riderCode,
    cultureCode,
  })(state);

  return cached.data?.orders.find(o => o.InvoiceNumber === orderId);
}

export async function navigateToOrderFromNotification(
  orderId: string,
): Promise<void> {
  if (!navigationRef.isReady()) {
    return;
  }

  let order = findOrderInCache(orderId);
  const state = store.getState();
  const {token, user, cultureCode} = state.auth;
  const riderCode = user?.RiderCode ?? '';

  if (!order && token && riderCode) {
    const result = await store.dispatch(
      api.endpoints.getResOrders.initiate(
        {token, riderCode, cultureCode},
        {forceRefetch: true},
      ),
    );
    order = result.data?.orders.find(o => o.InvoiceNumber === orderId);
  }

  if (!order) {
    return;
  }

  const screen =
    isOpenStatus(order.DeliveryStatus) ? 'ActiveDelivery' : 'OrderDetail';

  navigationRef.navigate('RiderHome', {
    screen,
    params: {orderDetail: order},
  });
}

function whenNavigationReady(run: () => void, attemptsLeft = 20): void {
  if (navigationRef.isReady()) {
    run();
    return;
  }
  if (attemptsLeft > 0) {
    setTimeout(() => whenNavigationReady(run, attemptsLeft - 1), 250);
  }
}

/** Record a new job from a push once, even if the SignalR hub also reported it. */
function noteJobFromPush(jobId: string): void {
  const {job} = store.getState();
  if (job.assignedJobId === jobId || job.active?.serverJobId === jobId) {
    return;
  }
  store.dispatch(
    addNotification({orderId: jobId, buyerName: '', message: i18n.t('youHaveNewJob')}),
  );
}

/** A new-job push arrived while the app was open: show the in-app "New job" alert. */
export function handleJobPushReceived(jobId: string): void {
  noteJobFromPush(jobId);
  store.dispatch(jobAssigned({jobId}));
}

/**
 * The rider tapped a new-job push (possibly launching the app from closed):
 * open Review orders for that job, or the running job if one is in progress.
 */
export function openJobFromPush(jobId: string): void {
  noteJobFromPush(jobId);
  const active = store.getState().job.active;
  if (!active) {
    store.dispatch(selectJobToStart(jobId));
  } else {
    store.dispatch(jobAssigned({jobId}));
  }
  whenNavigationReady(() => {
    navigationRef.navigate('RiderHome', {screen: active ? 'ActiveJob' : 'StartJob'});
  });
}
