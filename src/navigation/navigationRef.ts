import {createNavigationContainerRef} from '@react-navigation/native';
import type {RootStackParamList} from '@/types/navigation';
import type {OrderListItem} from '@/types/api';
import {store} from '@/store';
import {api} from '@/features/api/apiSlice';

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
    order.DeliveryStatus === 0 ? 'ActiveDelivery' : 'OrderDetail';

  navigationRef.navigate('RiderHome', {
    screen,
    params: {orderDetail: order},
  });
}
