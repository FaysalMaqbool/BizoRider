import type {NavigatorScreenParams} from '@react-navigation/native';
import type {OrderListItem} from './api';

export type AuthStackParamList = {
  splash: undefined;
  login: undefined;
};

export type RiderTabParamList = {
  HomeTab: undefined;
  JobsTab: undefined;
  EarningsTab: undefined;
  ProfileTab: undefined;
};

export type RiderStackParamList = {
  Tabs: NavigatorScreenParams<RiderTabParamList>;
  ActiveDelivery: {orderDetail: OrderListItem};
  StartJob: undefined;
  ActiveJob: undefined;
  JobHistory: undefined;
  JobDetail: {jobId: string};
  /** hideStatusChange: opened from job history, where the order's status is read-only. */
  /**
   * reviewJobId: opened from Start Job to check an order before the job starts;
   * the screen offers "Mark as verified" instead of status or job actions.
   */
  OrderDetail: {
    orderDetail: OrderListItem;
    hideStatusChange?: boolean;
    reviewJobId?: string;
  };
  Notifications: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  RiderHome: NavigatorScreenParams<RiderStackParamList>;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
