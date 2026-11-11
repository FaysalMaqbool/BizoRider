import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface RiderLocation {
  latitude: number;
  longitude: number;
  updatedAt: string;
}

export interface RiderState {
  isOnline: boolean;
  location: RiderLocation | null;
  /** When false, the app does not measure trip kilometres or ask for location. */
  calculateDistance: boolean;
}

const initialState: RiderState = {
  isOnline: true,
  location: null,
  calculateDistance: true,
};

const riderSlice = createSlice({
  name: 'rider',
  initialState,
  reducers: {
    setOnline: (state, action: PayloadAction<boolean>) => {
      state.isOnline = action.payload;
    },
    setLocation: (state, action: PayloadAction<RiderLocation>) => {
      state.location = action.payload;
    },
    clearLocation: state => {
      state.location = null;
    },
    setCalculateDistance: (state, action: PayloadAction<boolean>) => {
      state.calculateDistance = action.payload;
    },
  },
});

export const {setOnline, setLocation, clearLocation, setCalculateDistance} =
  riderSlice.actions;

/** Missing values from older saved sessions still measure distance. */
export function distanceTrackingEnabled(value: boolean | undefined): boolean {
  return value !== false;
}

export default riderSlice.reducer;
