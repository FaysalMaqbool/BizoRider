import Constants from 'expo-constants';

export const LIVE_API_URL = 'https://dispatch.riderapi.v2.bizo.squarecod.com';
export const DEV_API_URL = 'https://dev.managerapi.app.bizo.squarecod.com';

/** Server used by the whole app. Switch to DEV_API_URL for testing against dev. */
export const RIDER_API_BASE_URL: string = LIVE_API_URL;

/** Restaurant tenant domain suffix (e.g. demo.bizo.squarecod.com) */
export const TENANT_DOMAIN_SUFFIX =
  (Constants.expoConfig?.extra?.tenantDomainSuffix as string | undefined) ??
  '.bizo.squarecod.com';

export const DEFAULT_TENANT_SUBDOMAIN =
  (Constants.expoConfig?.extra?.defaultTenantSubdomain as string | undefined) ??
  'demo';

const getAPIBaseUrl = (): string => {
  const override = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;
  return override?.replace(/\/$/, '') || RIDER_API_BASE_URL;
};

export const API_BASE_URL = getAPIBaseUrl();

/** Builds full tenant host from login input (e.g. demo → demo.bizo.squarecod.com). */
export function buildTenantDomain(domainInput: string): string {
  const trimmed = domainInput
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '');

  if (!trimmed) {
    return '';
  }

  if (trimmed.endsWith('.squarecod.com')) {
    return trimmed;
  }

  return `${trimmed}${TENANT_DOMAIN_SUFFIX}`;
}

export const SIGNIN = `${API_BASE_URL}/Authentication/authenticate`;
export const CHECKDOMAINURL = `${API_BASE_URL}/Authentication/CheckDomain?url=`;
export const GET_RIDERS_ORDERS = `${API_BASE_URL}/RiderDelivery/GetOrderListByRiderCode?isAdmin=false`;
export const GET_RIDERS_Res_ORDERS = `${API_BASE_URL}/RiderDelivery/GetResOrderListByRiderCode?isAdmin=false`;
export const GET_RIDERS_ORDER_DETAILS = `${API_BASE_URL}/RiderDelivery/GetOrderDetailsByInvoiceID?invoiceNumber=`;
export const GET_RESTAURANT_ORDER_BY_ID = `${API_BASE_URL}/Restaurant/GetOrderById?orderCode=`;
export const GET_RIDER_ORDER_STATUS = `${API_BASE_URL}/RiderDelivery/UpdateRiderDeliveryStatus?invoiceNumber=`;
export const GET_RIDER_RES_ORDER_STATUS = `${API_BASE_URL}/RiderDelivery/UpdateResOrderRiderDeliveryStatus?orderCode=`;
export const UPDATE_RES_ORDER_DISTANCE = `${API_BASE_URL}/RiderDelivery/UpdateResOrderCoverDistance?orderCode=`;
export const GET_RES_RIDER_DASHBOARD = `${API_BASE_URL}/RiderDelivery/GetResRiderDashboard?riderCode=`;
export const GET_RIDER_DASHBOARD = `${API_BASE_URL}/Rider/GetDashboard?riderCode=`;
export const GET_RIDER_VEHICLE_RATE = `${API_BASE_URL}/RiderDelivery/GetRiderVehicleRate?riderCode=`;
export const SUBMIT_DELIVERY_TRIP = `${API_BASE_URL}/RiderDelivery/SubmitDeliveryTrip`;
export const START_RIDER_JOB = `${API_BASE_URL}/RiderJob/StartJob`;
export const COMPLETE_RIDER_JOB = `${API_BASE_URL}/RiderJob/CompleteJob`;
export const SELECT_RIDER_JOBS = `${API_BASE_URL}/RiderJob/Select`;
export const SELECT_ALL_RIDER_JOBS = `${API_BASE_URL}/RiderJob/SelectAllByRider`;
export const SELECT_RIDER_JOB_SEQUENCE = `${API_BASE_URL}/RiderJob/OrderSequenceSelect`;
export const SAVE_RIDER_TRACKING = `${API_BASE_URL}/RiderTracking/Save`;
export const SELECT_RIDER_TRACKING = `${API_BASE_URL}/RiderTracking/Select`;

