import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {logout, setCredentials} from '@/features/auth/authSlice';
import {
  SHOP_PREMISES_RADIUS_M,
  advanceJobStops,
  appendRoutePoint,
  moveJobStop,
  stopsFromOrders,
  type MoveDirection,
} from '@/features/job/jobLogic';
import type {ActiveJob, JobState} from '@/features/job/jobTypes';
import type {OrderListItem} from '@/types/api';
import {applyGpsSample, type GpsSample} from '@/utils/tripDistance';
import {normalizeUserData} from '@/utils/apiResponse';

const initialState: JobState = {
  active: null,
  history: [],
  assignedJobId: null,
  assignmentNotice: null,
  verifiedOrders: null,
  plannedOrder: null,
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
        riderCode?: string;
      }>,
    ) => {
      // Never replace a running job: its remaining stops and route would be
      // lost and the server job would never be completed.
      if (action.payload.orders.length === 0 || state.active) {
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
        riderCode: action.payload.riderCode || undefined,
      };
      state.active = job;
      state.assignmentNotice = null;
      state.verifiedOrders = null;
      state.plannedOrder = null;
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
        state.active.points = appendRoutePoint(
          state.active.points,
          result.acc.lastAccepted,
          state.active.lastSyncedAt ?? 0,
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
    /**
     * Mark the active stop delivered. `billedMeters` is the job distance at the
     * moment the rider tapped, where the next stop's leg starts.
     * `invoiceNumber` names the stop being completed: when it is no longer the
     * active one (already advanced by a server refresh), nothing changes, so a
     * late second completion can never skip the next stop.
     */
    completeCurrentStop: (
      state,
      action: PayloadAction<{billedMeters?: number; invoiceNumber?: string} | undefined>,
    ) => {
      if (!state.active || state.active.phase !== 'delivering') {
        return;
      }
      const expected = action.payload?.invoiceNumber;
      if (
        expected &&
        state.active.stops.find(stop => stop.status === 'active')?.invoiceNumber !== expected
      ) {
        return;
      }
      const advanced = advanceJobStops(state.active.stops);
      state.active.stops = advanced.stops;
      state.active.phase = advanced.phase;
      state.active.legStartMeters = action.payload?.billedMeters ?? state.active.billedMeters;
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
    /** Finish a returning job where the rider is, when GPS cannot confirm the shop. */
    requestJobFinish: state => {
      if (state.active?.phase === 'returning') {
        state.active.finishRequested = true;
      }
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
      // A new assignment is a different job: never attach its id to the job
      // already running, or that job's route and completion go to the wrong one.
      if (sameJob || state.active) {
        return;
      }
      state.assignmentNotice = {jobId};
    },
    dismissAssignmentNotice: state => {
      state.assignmentNotice = null;
    },
    /** The server says the assigned job is already finished: stop offering it. */
    assignedJobFinished: (state, action: PayloadAction<string>) => {
      const jobId = action.payload.trim();
      if (!jobId || state.assignedJobId !== jobId || state.active?.serverJobId === jobId) {
        return;
      }
      state.assignedJobId = null;
      if (state.assignmentNotice?.jobId === jobId) {
        state.assignmentNotice = null;
      }
    },
    setOrderVerified: (
      state,
      action: PayloadAction<{jobId: string; orderCode: string; verified: boolean}>,
    ) => {
      const {jobId, orderCode, verified} = action.payload;
      if (!jobId || !orderCode) {
        return;
      }
      const current =
        state.verifiedOrders?.jobId === jobId ? state.verifiedOrders.codes : [];
      const codes = current.filter(code => code !== orderCode);
      if (verified) {
        codes.push(orderCode);
      }
      state.verifiedOrders = {jobId, codes};
    },
    /** Save the rider's delivery order for a job that has not started yet. */
    setPlannedOrder: (state, action: PayloadAction<{jobId: string; codes: string[]}>) => {
      const {jobId, codes} = action.payload;
      if (!jobId) {
        return;
      }
      state.plannedOrder = {jobId, codes: [...codes]};
    },
    /** Change the delivery order of a running job's remaining stops. */
    moveActiveStop: (
      state,
      action: PayloadAction<{invoiceNumber: string; direction: MoveDirection}>,
    ) => {
      if (!state.active || state.active.phase !== 'delivering') {
        return;
      }
      state.active.stops = moveJobStop(
        state.active.stops,
        action.payload.invoiceNumber,
        action.payload.direction,
      );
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
    // A running job survives logout (manual or an expired session): its stops
    // and unsent route must still reach the server after the rider signs in.
    builder.addCase(logout, state => ({...initialState, active: state.active}));
    builder.addCase(setCredentials, (state, action) => {
      const riderCode = normalizeUserData(action.payload.user)?.RiderCode;
      if (state.active?.riderCode && riderCode && riderCode !== state.active.riderCode) {
        return initialState;
      }
      return undefined;
    });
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
  assignedJobFinished,
  setOrderVerified,
  setPlannedOrder,
  moveActiveStop,
  selectJobToStart,
  markTrackingSynced,
  completeJob,
  discardJob,
  requestJobFinish,
} = jobSlice.actions;

export default jobSlice.reducer;
