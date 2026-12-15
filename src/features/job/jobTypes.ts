import type {TripPoint} from '@/utils/tripDistance';

export type JobPhase = 'delivering' | 'returning';
export type JobStopStatus = 'pending' | 'active' | 'completed';

export interface ShopPremises {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface JobStop {
  invoiceNumber: string;
  fiscalSpanId: string;
  invoiceDate: string;
  buyerName: string;
  netAmount: number;
  billType: number;
  sequence: number;
  status: JobStopStatus;
  orderSource?: 'invoice' | 'restaurant';
  completedAt?: string;
  address?: string;
  phone?: string;
  paymentName?: string;
  isPaid?: boolean;
}

export interface ActiveJob {
  id: string;
  startedAt: string;
  phase: JobPhase;
  shop: ShopPremises;
  stops: JobStop[];
  points: TripPoint[];
  lastAccepted?: TripPoint;
  rawMeters: number;
  billedMeters: number;
  sampleCount: number;
  spikeStreak?: number;
  spikeCandidate?: TripPoint;
  /** Fixes rejected because the OS flagged them as fake GPS. */
  mockedCount?: number;
  serverJobId: string | null;
  lastSyncedAt?: number;
  /** Rider who started the job; another rider signing in on this phone drops it. */
  riderCode?: string;
  /** Billed metres when the previous stop was delivered (0 = leaving the shop). */
  legStartMeters?: number;
  /** Rider tapped "Finish job here" while returning (GPS could not confirm the shop). */
  finishRequested?: boolean;
}

export interface CompletedJob {
  id: string;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  billedMeters: number;
  rawMeters: number;
  sampleCount: number;
  shop: ShopPremises;
  stops: JobStop[];
  points: TripPoint[];
  autoCompleted: boolean;
  fuelAmount: number | null;
  ratePerKm: number | null;
  currency: string | null;
  truckCode: string | null;
  serverJobId: string | null;
}

export interface JobState {
  active: ActiveJob | null;
  history: CompletedJob[];
  /** Job id from the RiderJobAssigned hub event, used to load its orders. */
  assignedJobId: string | null;
  assignmentNotice: {jobId: string} | null;
  /** Orders the rider has checked and verified for an assigned job, before starting it. */
  verifiedOrders: {jobId: string; codes: string[]} | null;
  /** Delivery order the rider chose for an assigned job before starting it. */
  plannedOrder: {jobId: string; codes: string[]} | null;
}
