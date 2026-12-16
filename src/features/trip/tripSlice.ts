import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {logout} from '@/features/auth/authSlice';
import {
  applyGpsSample,
  downsamplePoints,
  type GpsSample,
  type TripPoint,
} from '@/utils/tripDistance';

export type TripStatus = 'idle' | 'tracking';

export interface CompletedTrip {
  invoiceNumber: string;
  startedAt: string;
  endedAt: string;
  billedMeters: number;
  rawMeters: number;
  sampleCount: number;
  fuelAmount: number | null;
  ratePerKm: number | null;
  truckCode: string | null;
  currency: string | null;
}

export interface ActiveTrip {
  invoiceNumber: string;
  startedAt: string;
  points: TripPoint[];
  lastAccepted?: TripPoint;
  rawMeters: number;
  billedMeters: number;
  sampleCount: number;
  spikeStreak?: number;
  spikeCandidate?: TripPoint;
  mockedCount?: number;
  destination?: {latitude: number; longitude: number} | null;
}

export interface TripState {
  status: TripStatus;
  active: ActiveTrip | null;
  history: CompletedTrip[];
}

const initialState: TripState = {
  status: 'idle',
  active: null,
  history: [],
};

const MAX_HISTORY = 200;

const tripSlice = createSlice({
  name: 'trip',
  initialState,
  reducers: {
    startTrip: (
      state,
      action: PayloadAction<{
        invoiceNumber: string;
        destination?: {latitude: number; longitude: number} | null;
      }>,
    ) => {
      if (
        state.active?.invoiceNumber === action.payload.invoiceNumber &&
        state.status === 'tracking'
      ) {
        return;
      }
      state.status = 'tracking';
      state.active = {
        invoiceNumber: action.payload.invoiceNumber,
        startedAt: new Date().toISOString(),
        points: [],
        rawMeters: 0,
        billedMeters: 0,
        sampleCount: 0,
        destination: action.payload.destination ?? null,
      };
    },
    recordGpsSample: (state, action: PayloadAction<GpsSample>) => {
      if (state.status !== 'tracking' || !state.active) {
        return;
      }

      const result = applyGpsSample(
        {
          lastAccepted: state.active.lastAccepted,
          rawMeters: state.active.rawMeters,
          billedMeters: state.active.billedMeters,
          sampleCount: state.active.sampleCount,
          spikeStreak: state.active.spikeStreak,
          spikeCandidate: state.active.spikeCandidate,
          mockedCount: state.active.mockedCount,
        },
        action.payload,
      );

      state.active.rawMeters = result.acc.rawMeters;
      state.active.billedMeters = result.acc.billedMeters;
      state.active.sampleCount = result.acc.sampleCount;
      state.active.lastAccepted = result.acc.lastAccepted;
      state.active.spikeStreak = result.acc.spikeStreak;
      state.active.spikeCandidate = result.acc.spikeCandidate;
      state.active.mockedCount = result.acc.mockedCount;

      if (result.accepted && result.acc.lastAccepted) {
        state.active.points = downsamplePoints(
          state.active.points,
          result.acc.lastAccepted,
        );
      }
    },
    completeTrip: (
      state,
      action: PayloadAction<{
        fuelAmount: number | null;
        ratePerKm: number | null;
        truckCode?: string | null;
        currency?: string | null;
      }>,
    ) => {
      if (!state.active) {
        state.status = 'idle';
        return;
      }

      // No straight-line cap: real road routes (U-turns, one-ways) are often
      // more than 1.5x the crow-fly distance, and capping underpaid riders.
      const billedMeters = state.active.billedMeters;

      const completed: CompletedTrip = {
        invoiceNumber: state.active.invoiceNumber,
        startedAt: state.active.startedAt,
        endedAt: new Date().toISOString(),
        billedMeters,
        rawMeters: state.active.rawMeters,
        sampleCount: state.active.sampleCount,
        fuelAmount: action.payload.fuelAmount,
        ratePerKm: action.payload.ratePerKm,
        truckCode: action.payload.truckCode ?? null,
        currency: action.payload.currency ?? null,
      };

      state.history.unshift(completed);
      if (state.history.length > MAX_HISTORY) {
        state.history = state.history.slice(0, MAX_HISTORY);
      }
      state.active = null;
      state.status = 'idle';
    },
    discardActiveTrip: state => {
      state.active = null;
      state.status = 'idle';
    },
    archiveJobTrip: (state, action: PayloadAction<CompletedTrip>) => {
      state.history.unshift(action.payload);
      if (state.history.length > MAX_HISTORY) {
        state.history = state.history.slice(0, MAX_HISTORY);
      }
    },
  },
  extraReducers: builder => {
    builder.addCase(logout, () => initialState);
  },
});

export const {
  startTrip,
  recordGpsSample,
  completeTrip,
  discardActiveTrip,
  archiveJobTrip,
} = tripSlice.actions;

export default tripSlice.reducer;
