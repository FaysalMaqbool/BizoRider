import {createApi} from '@reduxjs/toolkit/query/react';
import type {
  AuthResponse,
  DomainCheckResponse,
  ApiListResponse,
  OrderListItem,
  OrderDetail,
  RiderVehicleRate,
  DeliveryTripPayload,
  StartRiderJobPayload,
  RiderTrackingPayload,
} from '@/types/api';
import {
  SIGNIN,
  CHECKDOMAINURL,
  GET_RIDERS_ORDERS,
  GET_RIDERS_Res_ORDERS,
  GET_RIDERS_ORDER_DETAILS,
  GET_RESTAURANT_ORDER_BY_ID,
  GET_RIDER_ORDER_STATUS,
  GET_RIDER_RES_ORDER_STATUS,
  UPDATE_RES_ORDER_DISTANCE,
  GET_RES_RIDER_DASHBOARD,
  GET_RIDER_DASHBOARD,
  GET_RIDER_VEHICLE_RATE,
  SUBMIT_DELIVERY_TRIP,
  START_RIDER_JOB,
  COMPLETE_RIDER_JOB,
  SELECT_RIDER_JOBS,
  SELECT_ALL_RIDER_JOBS,
  SELECT_RIDER_JOB_SEQUENCE,
  SAVE_RIDER_TRACKING,
  SELECT_RIDER_TRACKING,
} from '@/constants/api';
import {getErrorMessage, reportUnauthorized} from '@/services/apiClient';
import {
  extractOrdersList,
  isUnauthorizedResponse,
  parseVehicleRate,
} from '@/utils/apiResponse';
import {
  listFromPayload,
  normalizeRestaurantOrder,
  parseRiderDashboard,
  parseRiderHomeDashboard,
  parseRiderJobs,
  parseRiderJobsTotal,
  parseTrackingPoints,
  parseOrderSequence,
  payloadOf,
  restaurantDetailToOrder,
  type RiderDashboard,
} from '@/utils/riderApi';
import axios from 'axios';
import {
  logApiError,
  logApiRequest,
  logApiResponse,
  safeRequestBody,
} from '@/utils/apiDebug';
import {DeliveryStatus} from '@/utils/deliveryStatus';
import {noteServerDate, serverClockSkewMs, toServerClock} from '@/utils/serverClock';

type BaseQueryArgs = {
  url: string;
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
};

const axiosBaseQuery =
  () =>
  async ({url, method = 'GET', body, headers = {}}: BaseQueryArgs) => {
    logApiRequest({
      method,
      url,
      body: safeRequestBody(body),
      headers,
    });

    const sentAt = Date.now();
    try {
      const result = await axios.request({
        url,
        method,
        data: body,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? {'Content-Type': 'application/json'} : {}),
          ...headers,
        },
        timeout: 30000,
      });

      noteServerDate(result.headers?.date, sentAt, Date.now());
      logApiResponse({
        method,
        url,
        status: result.status,
        data: result.data,
      });

      return {data: result.data};
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        // Expired or revoked session: sign out instead of failing quietly forever.
        reportUnauthorized(headers['x-auth'] ?? headers.Authorization);
      }
      if (axios.isAxiosError(error)) {
        logApiError({
          method,
          url,
          status: error.response?.status,
          statusText: error.response?.statusText,
          responseData: error.response?.data,
          message: error.message,
        });
      } else {
        logApiError({
          method,
          url,
          message: error instanceof Error ? error.message : String(error),
        });
      }

      return {
        error: {
          message: getErrorMessage(error),
          status: axios.isAxiosError(error)
            ? error.response?.status
            : undefined,
        },
      };
    }
  };

/** Phone local time, e.g. 2026-10-21 02:40:00 PM. */
function formatPhoneDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const meridiem = hours24 >= 12 ? 'PM' : 'AM';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(hours12)}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${meridiem}`;
}

/**
 * UTC clock time with no zone marker, e.g. 2026-10-21T09:40:00.
 * The server keeps job times as UTC clock times. StartJob converts a time that
 * carries a zone (`Z`, `+05:00`) into the server's own zone (UTC+3 on live)
 * before storing it, so those starts showed 3 hours late. A plain UTC clock
 * time has nothing to convert and is stored as sent.
 */
export function formatUtcClock(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toISOString().replace(/\.\d{3}Z$/, '');
}

/** Local date-time with offset, e.g. 2026-10-21T14:40:00+05:00. */
function formatDateTimeOffset(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const pad = (n: number) => String(Math.abs(Math.trunc(n))).padStart(2, '0');
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${pad(Math.trunc(Math.abs(offsetMin) / 60))}:${pad(Math.abs(offsetMin) % 60)}`;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  tagTypes: ['Orders', 'OrderDetail', 'RiderJobs', 'RiderTracking'],
  endpoints: builder => ({
    checkDomain: builder.mutation<DomainCheckResponse, string>({
      query: domain => ({
        url: `${CHECKDOMAINURL}${encodeURIComponent(domain)}`,
        method: 'GET',
      }),
    }),
    login: builder.mutation<
      AuthResponse,
      {
        username: string;
        password: string;
        url: string;
        isAdmin?: boolean;
        cultureCode?: string;
      }
    >({
      query: ({
        username,
        password,
        url,
        isAdmin = false,
        cultureCode = 'en-US',
      }) => ({
        url: SIGNIN,
        method: 'POST',
        body: {
          Username: username,
          Password: password,
          Url: url,
          IsAdmin: isAdmin,
          CultureCode: cultureCode,
        },
      }),
    }),
    getOrders: builder.query<
      {orders: OrderListItem[]; unauthorized: boolean},
      {token: string; riderCode: string; cultureCode: string; skip?: number; next?: number}
    >({
      query: ({token, riderCode, cultureCode, skip = 1, next = 100}) => ({
        url: `${GET_RIDERS_ORDERS}&riderCode=${encodeURIComponent(riderCode)}&cultureCode=${encodeURIComponent(cultureCode)}&skip=${skip}&next=${next}`,
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }),
      transformResponse: (response: ApiListResponse<OrderListItem[]>) => ({
        orders: extractOrdersList(response),
        unauthorized: isUnauthorizedResponse(response),
      }),
      providesTags: ['Orders'],
    }),
    getOrderDetail: builder.query<
      ApiListResponse<OrderDetail>,
      {token: string; invoiceNumber: string; cultureCode: string; fiscalSpanId: string}
    >({
      query: ({token, invoiceNumber, cultureCode, fiscalSpanId}) => ({
        url: `${GET_RIDERS_ORDER_DETAILS}${encodeURIComponent(invoiceNumber)}&cultureCode=${encodeURIComponent(cultureCode)}&fiscalSpanID=${encodeURIComponent(fiscalSpanId)}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: ApiListResponse<OrderDetail>, _meta, arg) => {
        return response;
      },
      providesTags: (_result, _error, arg) => [
        {type: 'OrderDetail', id: arg.invoiceNumber},
      ],
    }),
    updateOrderStatus: builder.mutation<
      unknown,
      {
        token: string;
        invoiceNumber: string;
        fiscalSpanId: string;
        status: DeliveryStatus;
        storeCode: string;
      }
    >({
      query: ({token, invoiceNumber, fiscalSpanId, status}) => ({
        url: `${GET_RIDER_ORDER_STATUS}${encodeURIComponent(invoiceNumber)}&fiscalSpanId=${encodeURIComponent(fiscalSpanId)}&status=${encodeURIComponent(status)}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      invalidatesTags: ['Orders', 'OrderDetail'],
    }),
    getRiderVehicleRate: builder.query<
      RiderVehicleRate | null,
      {token: string; riderCode: string}
    >({
      query: ({token, riderCode}) => ({
        url: `${GET_RIDER_VEHICLE_RATE}${encodeURIComponent(riderCode)}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: unknown) => parseVehicleRate(response),
    }),
    submitDeliveryTrip: builder.mutation<
      unknown,
      {token: string; body: DeliveryTripPayload}
    >({
      query: ({token, body}) => ({
        url: SUBMIT_DELIVERY_TRIP,
        method: 'POST',
        body,
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
    }),
    getResOrders: builder.query<
      {orders: OrderListItem[]; unauthorized: boolean},
      {token: string; riderCode: string; cultureCode: string; riderJobId?: string; skip?: number; next?: number}
    >({
      query: ({token, riderCode, cultureCode, riderJobId, skip = 1, next = 100}) => {
        const jobQuery = riderJobId
          ? `&riderJobId=${encodeURIComponent(riderJobId)}`
          : '';
        return {
          url: `${GET_RIDERS_Res_ORDERS}&riderCode=${encodeURIComponent(riderCode)}&cultureCode=${encodeURIComponent(cultureCode)}&skip=${skip}&next=${next}${jobQuery}`,
          method: 'GET' as const,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      transformResponse: (response: unknown) => ({
        orders: listFromPayload(payloadOf(response))
          .map(normalizeRestaurantOrder)
          .filter((item): item is OrderListItem => item != null),
        unauthorized: isUnauthorizedResponse(response),
      }),
      providesTags: ['Orders'],
    }),
    getResOrderDetail: builder.query<
      OrderDetail | null,
      {
        token: string;
        orderCode: string;
        cultureCode: string;
        riderCode?: string;
        fiscalSpanId?: string;
        buyerName?: string;
        invoiceDate?: string;
        netAmount?: number;
        deliveryStatus?: DeliveryStatus;
        billType?: number;
      }
    >({
      async queryFn(arg, _api, _extra, baseQuery) {
        const culture = arg.cultureCode || 'en-US';
        const headers = {
          Authorization: `Bearer ${arg.token}`,
          'x-auth': arg.token,
        };
        const fallback: OrderListItem = {
          InvoiceNumber: arg.orderCode,
          InvoiceDate: arg.invoiceDate ?? '',
          BuyerName: arg.buyerName || arg.orderCode,
          NetAmount: arg.netAmount ?? 0,
          DeliveryStatus: arg.deliveryStatus ?? DeliveryStatus.Pending,
          BillType: arg.billType ?? 0,
          FiscalSpanID: arg.fiscalSpanId ?? '',
          orderSource: 'restaurant',
        };
        const detail = await baseQuery({
          url: `${GET_RESTAURANT_ORDER_BY_ID}${encodeURIComponent(arg.orderCode)}&cultureCode=${encodeURIComponent(culture)}`,
          method: 'GET',
          headers,
        });
        const mapped = restaurantDetailToOrder(
          'data' in detail ? detail.data : null,
          fallback,
        );
        if (mapped) {
          return {data: mapped};
        }
        if ('error' in detail && detail.error) {
          return {error: detail.error};
        }
        return {data: null};
      },
    }),
    updateResOrderStatus: builder.mutation<
      unknown,
      {
        token: string;
        orderCode: string;
        fiscalSpanId?: string;
        status: DeliveryStatus;
        riderJobId?: string | null;
        deliveredOn?: string | null;
        isPaid?: boolean;
      }
    >({
      query: ({token, orderCode, fiscalSpanId, status, riderJobId, deliveredOn, isPaid}) => {
        const span = Number(fiscalSpanId);
        const localDeliveredOn = deliveredOn ? formatPhoneDateTime(deliveredOn) : undefined;
        const payload = {
          orderCode,
          fiscalSpanId: Number.isFinite(span) ? span : 0,
          status,
          riderJobId: riderJobId ?? null,
          deliveredOn: localDeliveredOn ?? null,
          isPaid: isPaid ?? null,
        };
        const query = [
          `fiscalSpanId=${encodeURIComponent(String(payload.fiscalSpanId))}`,
          `status=${encodeURIComponent(String(payload.status))}`,
        ];
        if (riderJobId) {
          query.push(`riderJobId=${encodeURIComponent(riderJobId)}`);
        }
        if (localDeliveredOn) {
          query.push(`deliveredOn=${encodeURIComponent(localDeliveredOn)}`);
        }
        if (isPaid != null) {
          query.push(`isPaid=${isPaid ? 'true' : 'false'}`);
        }
        return {
          url: `${GET_RIDER_RES_ORDER_STATUS}${encodeURIComponent(orderCode)}&${query.join('&')}`,
          method: 'GET' as const,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      invalidatesTags: ['Orders', 'OrderDetail'],
    }),
    updateResOrderDistance: builder.mutation<
      unknown,
      {token: string; orderCode: string; totalDistanceKm: number}
    >({
      query: ({token, orderCode, totalDistanceKm}) => ({
        url: `${UPDATE_RES_ORDER_DISTANCE}${encodeURIComponent(orderCode)}&totalDistance=${encodeURIComponent(String(totalDistanceKm))}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
    }),
    getResRiderDashboard: builder.query<
      {pending: number; completed: number} | null,
      {token: string; riderCode: string}
    >({
      query: ({token, riderCode}) => ({
        url: `${GET_RES_RIDER_DASHBOARD}${encodeURIComponent(riderCode)}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: unknown) => parseRiderDashboard(response),
      // Counts change whenever an order does, so refresh with the order list.
      providesTags: ['Orders'],
    }),
    getRiderDashboard: builder.query<
      RiderDashboard | null,
      {token: string; riderCode: string; recentCount?: number}
    >({
      query: ({token, riderCode, recentCount = 5}) => ({
        url: `${GET_RIDER_DASHBOARD}${encodeURIComponent(riderCode)}&recentCount=${recentCount}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: unknown) => parseRiderHomeDashboard(response),
      providesTags: ['Orders'],
    }),
    startRiderJob: builder.mutation<
      unknown,
      {token: string; body: StartRiderJobPayload}
    >({
      query: ({token, body}) => {
        const payload: StartRiderJobPayload = {
          RiderJobId: body.RiderJobId ?? '',
          RiderCode: body.RiderCode ?? '',
          StartedOn: body.StartedOn ? formatUtcClock(toServerClock(body.StartedOn)) : '',
          StartLatitude: body.StartLatitude ?? '0',
          StartLongitude: body.StartLongitude ?? '0',
          TerminalGuid: body.TerminalGuid ?? '',
        };
        console.log('[riderJobs] StartJob payload', JSON.stringify(payload), {
          phoneStartedOn: body.StartedOn ?? '',
          serverClockSkewMs: serverClockSkewMs(),
        });
        return {
          url: START_RIDER_JOB,
          method: 'POST' as const,
          body: payload,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      transformResponse: (response: unknown) => {
        console.log('[riderJobs] StartJob response', JSON.stringify(response));
        return response;
      },
      transformErrorResponse: error => {
        console.log('[riderJobs] StartJob error', JSON.stringify(error));
        return error;
      },
      invalidatesTags: ['RiderJobs'],
    }),
    completeRiderJob: builder.mutation<
      unknown,
      {
        token: string;
        riderJobId: string;
        endLatitude: string;
        endLongitude: string;
        completionTime: string;
      }
    >({
      query: ({token, riderJobId, endLatitude, endLongitude, completionTime}) => {
        const payload = {
          riderJobId,
          endLatitude,
          endLongitude,
          completionTime: formatDateTimeOffset(toServerClock(completionTime)),
        };
        const query = [
          `riderJobId=${encodeURIComponent(payload.riderJobId)}`,
          `endLatitude=${encodeURIComponent(payload.endLatitude)}`,
          `endLongitude=${encodeURIComponent(payload.endLongitude)}`,
          `completionTime=${encodeURIComponent(payload.completionTime)}`,
        ].join('&');
        return {
          url: `${COMPLETE_RIDER_JOB}?${query}`,
          method: 'POST' as const,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      invalidatesTags: ['RiderJobs', 'Orders'],
    }),
    getRiderJobs: builder.query<
      ReturnType<typeof parseRiderJobs>,
      {token: string; riderCode: string; riderJobId?: string; skip?: number; next?: number}
    >({
      query: ({token, riderCode, riderJobId, skip = 1, next = 50}) => {
        const params = new URLSearchParams({
          riderCode,
          skip: String(skip),
          next: String(next),
        });
        if (riderJobId) {
          params.set('riderJobId', riderJobId);
        }
        return {
          url: `${SELECT_RIDER_JOBS}?${params.toString()}`,
          method: 'GET' as const,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      transformResponse: (response: unknown, _meta, arg) => {
        return parseRiderJobs(response);
      },
      providesTags: ['RiderJobs'],
    }),
    getAllRiderJobs: builder.query<
      ReturnType<typeof parseRiderJobs>,
      {token: string; riderCode: string; skip?: number; next?: number}
    >({
      query: ({token, riderCode, skip = 1, next = 100}) => ({
        url: `${SELECT_ALL_RIDER_JOBS}?riderCode=${encodeURIComponent(riderCode)}&skip=${skip}&next=${next}`,
        method: 'GET' as const,
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: unknown, _meta, arg) => {
        return parseRiderJobs(response);
      },
      providesTags: ['RiderJobs'],
    }),
    /** SelectAllByRider one page at a time (`skip` is the 1-based page number). */
    getRiderJobPages: builder.infiniteQuery<
      {jobs: ReturnType<typeof parseRiderJobs>; total: number | null},
      {token: string; riderCode: string; pageSize: number},
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage, allPages, lastPageParam, _params, arg) => {
          if (lastPage.jobs.length < arg.pageSize) {
            return undefined;
          }
          const loaded = allPages.reduce((count, page) => count + page.jobs.length, 0);
          if (lastPage.total != null && loaded >= lastPage.total) {
            return undefined;
          }
          return lastPageParam + 1;
        },
      },
      query: ({queryArg, pageParam}) => ({
        url: `${SELECT_ALL_RIDER_JOBS}?riderCode=${encodeURIComponent(queryArg.riderCode)}&skip=${pageParam}&next=${queryArg.pageSize}`,
        method: 'GET' as const,
        headers: {
          Authorization: `Bearer ${queryArg.token}`,
          'x-auth': queryArg.token,
        },
      }),
      transformResponse: (response: unknown) => ({
        jobs: parseRiderJobs(response),
        total: parseRiderJobsTotal(response),
      }),
      providesTags: ['RiderJobs'],
    }),
    getRiderJobSequence: builder.query<
      ReturnType<typeof parseOrderSequence>,
      {token: string; riderJobId: string; orderCode?: string}
    >({
      query: ({token, riderJobId, orderCode}) => {
        const params = new URLSearchParams({riderJobId: String(riderJobId)});
        if (orderCode) {
          params.set('orderCode', orderCode);
        }
        return {
          url: `${SELECT_RIDER_JOB_SEQUENCE}?${params.toString()}`,
          method: 'GET' as const,
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth': token,
          },
        };
      },
      transformResponse: (response: unknown) => parseOrderSequence(response),
    }),
    saveRiderTracking: builder.mutation<
      unknown,
      {token: string; body: RiderTrackingPayload}
    >({
      query: ({token, body}) => ({
        url: SAVE_RIDER_TRACKING,
        method: 'POST',
        body,
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
    }),
    getRiderTracking: builder.query<
      ReturnType<typeof parseTrackingPoints>,
      {token: string; riderId: string; riderJobId: string; skip?: number; next?: number}
    >({
      query: ({token, riderId, riderJobId, skip = 1, next = 500}) => ({
        url: `${SELECT_RIDER_TRACKING}?riderJobId=${encodeURIComponent(riderJobId)}&riderId=${encodeURIComponent(riderId)}&skip=${skip}&next=${next}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-auth': token,
        },
      }),
      transformResponse: (response: unknown) => parseTrackingPoints(response),
      providesTags: (_result, _error, arg) => [
        {type: 'RiderTracking', id: arg.riderJobId},
      ],
    }),
  }),
});

export const {
  useCheckDomainMutation,
  useLoginMutation,
  useGetOrdersQuery,
  useLazyGetOrdersQuery,
  useGetOrderDetailQuery,
  useLazyGetOrderDetailQuery,
  useUpdateOrderStatusMutation,
  useGetRiderVehicleRateQuery,
  useSubmitDeliveryTripMutation,
  useGetResOrdersQuery,
  useLazyGetResOrdersQuery,
  useLazyGetResOrderDetailQuery,
  useUpdateResOrderStatusMutation,
  useUpdateResOrderDistanceMutation,
  useGetResRiderDashboardQuery,
  useGetRiderDashboardQuery,
  useStartRiderJobMutation,
  useCompleteRiderJobMutation,
  useGetRiderJobsQuery,
  useGetAllRiderJobsQuery,
  useGetRiderJobPagesInfiniteQuery,
  useGetRiderJobSequenceQuery,
  useLazyGetRiderJobSequenceQuery,
  useSaveRiderTrackingMutation,
  useGetRiderTrackingQuery,
} = api;
