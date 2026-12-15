import {createSlice, PayloadAction, nanoid} from '@reduxjs/toolkit';
import type {OrderListItem} from '@/types/api';
import {logout} from '@/features/auth/authSlice';
import {isOpenStatus} from '@/utils/deliveryStatus';

export interface AppNotification {
  id: string;
  orderId: string;
  buyerName: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface NotificationsState {
  items: AppNotification[];
  pushEnabled: boolean;
  lastKnownOrderIds: string[];
  registeredPushToken: string | null;
  pendingAlertOrder: OrderListItem | null;
}

const initialState: NotificationsState = {
  items: [],
  pushEnabled: true,
  lastKnownOrderIds: [],
  registeredPushToken: null,
  pendingAlertOrder: null,
};

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    addNotification: (
      state,
      action: PayloadAction<Omit<AppNotification, 'id' | 'read' | 'createdAt'> & {createdAt?: string}>,
    ) => {
      state.items.unshift({
        id: nanoid(),
        read: false,
        createdAt: action.payload.createdAt ?? new Date().toISOString(),
        orderId: action.payload.orderId,
        buyerName: action.payload.buyerName,
        message: action.payload.message,
      });
    },
    markRead: (state, action: PayloadAction<string>) => {
      const item = state.items.find(n => n.id === action.payload);
      if (item) item.read = true;
    },
    markAllRead: state => {
      state.items.forEach(n => {
        n.read = true;
      });
    },
    setPushEnabled: (state, action: PayloadAction<boolean>) => {
      state.pushEnabled = action.payload;
    },
    setLastKnownOrderIds: (state, action: PayloadAction<string[]>) => {
      state.lastKnownOrderIds = action.payload;
    },
    setRegisteredPushToken: (state, action: PayloadAction<string | null>) => {
      state.registeredPushToken = action.payload;
    },
    setPendingAlertOrder: (
      state,
      action: PayloadAction<OrderListItem | null>,
    ) => {
      state.pendingAlertOrder = action.payload;
    },
    clearNotifications: state => {
      state.items = [];
    },
  },
  extraReducers: builder => {
    // Forget the sent token so the next rider on this phone registers it again;
    // otherwise the server keeps it linked to the rider who logged out.
    builder.addCase(logout, state => {
      state.registeredPushToken = null;
    });
  },
});

export const {
  addNotification,
  markRead,
  markAllRead,
  setPushEnabled,
  setLastKnownOrderIds,
  setRegisteredPushToken,
  setPendingAlertOrder,
  clearNotifications,
} = notificationsSlice.actions;

export default notificationsSlice.reducer;

export function detectNewOrders(
  orders: OrderListItem[],
  knownIds: string[],
): OrderListItem[] {
  const known = new Set(knownIds);
  return orders.filter(
    o => isOpenStatus(o.DeliveryStatus) && !known.has(o.InvoiceNumber),
  );
}
