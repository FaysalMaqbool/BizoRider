import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {logout} from '@/features/auth/authSlice';
import {
  SHOP_PREMISES_RADIUS_M,
  advanceJobStops,
  appendRoutePoint,
  stopsFromOrders,
} from '@/features/job/jobLogic';
import type {ActiveJob, JobState} from '@/features/job/jobTypes';
import type {OrderListItem} from '@/types/api';
import {applyGpsSample, type GpsSample} from '@/utils/tripDistance';

const initialState: JobState = {
  active: null,
  history: [],
  assignedJobId: null,
  assignmentNotice: null,
};

const jobSlice = createSlice({
  name: 'job',
  initialState,
  reducers: {
    startJob: (
      state,
      action: PayloadAction<{
        orders: OrderListItem[];
        shop: {latitude: number; longitude: number; name?: string};
        serverJobId?: string | null;
      }>,
    ) => {
      if (action.payload.orders.length === 0) {
        return;
      }
      const nextServerId = action.payload.serverJobId || state.assignedJobId;
      if (state.active?.serverJobId && state.active.serverJobId === nextServerId) {
        return;
      }

      const now = new Date().toISOString();
      const job: ActiveJob = {
        id: `job-${Date.now()}`,
        startedAt: now,
        phase: 'delivering',
        shop: {
          name: action.payload.shop.name?.trim() || 'Shop',
          latitude: action.payload.shop.latitude,
          longitude: action.payload.shop.longitude,
          radiusMeters: SHOP_PREMISES_RADIUS_M,
        },
        stops: stopsFromOrders(action.payload.orders),
        points: [],
        rawMeters: 0,
        billedMeters: 0,
        sampleCount: 0,
        serverJobId: action.payload.serverJobId || state.assignedJobId,
      };
      state.active = job;
      state.assignmentNotice = null;
    },
    recordJobSample: (state, action: PayloadAction<GpsSample>) => {
      if (!state.active) {
        return;
      }

      const result = applyGpsSample(
        {
          lastAccepted: state.active.lastAccepted,
          rawMeters: state.active.rawMeters,
          billedMeters: state.active.billedMeters,
          sampleCount: state.active.sampleCount,
        },
        action.payload,
      );

      state.active.rawMeters = result.acc.rawMeters;
      state.active.billedMeters = result.acc.billedMeters;
      state.active.sampleCount = result.acc.sampleCount;
      state.active.lastAccepted = result.acc.lastAccepted;

      if (result.accepted && result.acc.lastAccepted) {
        state.active.points = appendRoutePoint(
          state.active.points,
          result.acc.lastAccepted,
        );
      }
    },
    setStopContact: (
      state,
      action: PayloadAction<{
        invoiceNumber: string;
        address?: string;
        phone?: string;
        paymentName?: string;
        isPaid?: boolean;
      }>,
    ) => {
      const stop = state.active?.stops.find(
        item => item.invoiceNumber === action.payload.invoiceNumber,
      );
      if (!stop) {
        return;
      }
      if (action.payload.address) {
        stop.address = action.payload.address;
      }
      if (action.payload.phone) {
        stop.phone = action.payload.phone;
      }
      if (action.payload.paymentName) {
        stop.paymentName = action.payload.paymentName;
      }
      if (action.payload.isPaid != null) {
        stop.isPaid = action.payload.isPaid;
      }
    },
    completeCurrentStop: state => {
      if (!state.active || state.active.phase !== 'delivering') {
        return;
      }
      const advanced = advanceJobStops(state.active.stops);
      state.active.stops = advanced.stops;
      state.active.phase = advanced.phase;
    },
    completeJob: (
      state,
      action: PayloadAction<{
        endedAt: string;
        autoCompleted: boolean;
        fuelAmount: number | null;
        ratePerKm: number | null;
        currency: string | null;
        truckCode: string | null;
      }>,
    ) => {
      if (!state.active || state.active.phase !== 'returning') {
        return;
      }

      const active = state.active;
      if (state.assignedJobId && state.assignedJobId === active.serverJobId) {
        state.assignedJobId = null;
      }
      if (state.assignmentNotice?.jobId === active.serverJobId) {
        state.assignmentNotice = null;
      }
      state.active = null;
    },
    setServerJobId: (state, action: PayloadAction<string>) => {
      if (state.active && action.payload) {
        state.active.serverJobId = action.payload;
      }
    },
    jobAssigned: (state, action: PayloadAction<{jobId: string}>) => {
      const jobId = action.payload.jobId.trim();
      if (!jobId) {
        return;
      }
      const sameJob =
        state.assignedJobId === jobId || state.active?.serverJobId === jobId;
      state.assignedJobId = jobId;
      if (state.active && !state.active.serverJobId) {
        state.active.serverJobId = jobId;
      }
      if (sameJob || state.active) {
        return;
      }
      state.assignmentNotice = {jobId};
    },
    dismissAssignmentNotice: state => {
      state.assignmentNotice = null;
    },
    selectJobToStart: (state, action: PayloadAction<string>) => {
      const jobId = action.payload.trim();
      if (!jobId) {
        return;
      }
      state.assignedJobId = jobId;
      state.assignmentNotice = null;
    },
    markTrackingSynced: (state, action: PayloadAction<number>) => {
      if (state.active) {
        state.active.lastSyncedAt = action.payload;
      }
    },
    discardJob: state => {
      state.active = null;
    },
  },
  extraReducers: builder => {
    builder.addCase(logout, () => initialState);
  },
});

export const {
  startJob,
  recordJobSample,
  setStopContact,
  completeCurrentStop,
  setServerJobId,
  jobAssigned,
  dismissAssignmentNotice,
  selectJobToStart,
  markTrackingSynced,
  completeJob,
  discardJob,
} = jobSlice.actions;

export default jobSlice.reducer;
