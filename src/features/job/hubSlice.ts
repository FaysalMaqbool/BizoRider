import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {logout} from '@/features/auth/authSlice';

export type HubStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface HubState {
  status: HubStatus;
  error: string | null;
  lastEvent: string | null;
}

const initialState: HubState = {
  status: 'idle',
  error: null,
  lastEvent: null,
};

const hubSlice = createSlice({
  name: 'hub',
  initialState,
  reducers: {
    setHubStatus: (
      state,
      action: PayloadAction<{status: HubStatus; error?: string | null}>,
    ) => {
      state.status = action.payload.status;
      state.error = action.payload.error ?? null;
    },
    hubEventReceived: (state, action: PayloadAction<string>) => {
      state.lastEvent = action.payload;
      state.error = null;
    },
  },
  extraReducers: builder => {
    builder.addCase(logout, () => initialState);
  },
});

export const {setHubStatus, hubEventReceived} = hubSlice.actions;
export default hubSlice.reducer;
