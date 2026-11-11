import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {logout} from '@/features/auth/authSlice';
import type {OrderListItem} from '@/types/api';
import type {DeliveryStep} from '@/components/ui/DeliveryStepper';

export interface ActiveDelivery {
  order: OrderListItem;
  step: DeliveryStep;
  startedAt: string;
  proofPhotoUri?: string;
}

export interface DeliveryState {
  active: ActiveDelivery | null;
}

const initialState: DeliveryState = {
  active: null,
};

const deliverySlice = createSlice({
  name: 'delivery',
  initialState,
  reducers: {
    startDelivery: (
      state,
      action: PayloadAction<{order: OrderListItem; step?: DeliveryStep}>,
    ) => {
      state.active = {
        order: action.payload.order,
        step: action.payload.step ?? 'assigned',
        startedAt: new Date().toISOString(),
      };
    },
    setDeliveryStep: (state, action: PayloadAction<DeliveryStep>) => {
      if (state.active) {
        state.active.step = action.payload;
      }
    },
    setProofPhoto: (state, action: PayloadAction<string>) => {
      if (state.active) {
        state.active.proofPhotoUri = action.payload;
      }
    },
    clearDelivery: state => {
      state.active = null;
    },
  },
  extraReducers: builder => {
    builder.addCase(logout, () => initialState);
  },
});

export const {startDelivery, setDeliveryStep, setProofPhoto, clearDelivery} =
  deliverySlice.actions;

export default deliverySlice.reducer;
