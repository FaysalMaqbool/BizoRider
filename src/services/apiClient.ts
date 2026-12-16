import axios, {AxiosError, InternalAxiosRequestConfig} from 'axios';
import {API_BASE_URL} from '@/constants/api';
import type {RootState} from '@/store';

let getState: (() => RootState) | null = null;
let onUnauthorized: (() => void) | null = null;

export const setupApiClient = (
  stateGetter: () => RootState,
  unauthorizedHandler: () => void,
) => {
  getState = stateGetter;
  onUnauthorized = unauthorizedHandler;
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getState?.().auth.token;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
    config.headers['x-auth'] = token;
  }
  return config;
});

/**
 * The server answered 401 to a request sent with `sentToken`. Sign the rider
 * out, unless that token is no longer the current one (a late reply from a
 * previous session must not log out a rider who has just signed in again).
 */
export const reportUnauthorized = (sentToken: string | null | undefined) => {
  const current = getState?.().auth.token;
  const sent = (sentToken ?? '').replace(/^Bearer\s+/i, '').trim();
  if (current && sent && sent === current) {
    onUnauthorized?.();
  }
};

apiClient.interceptors.response.use(
  response => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const headers = error.config?.headers;
      reportUnauthorized(
        (headers?.['x-auth'] as string | undefined) ??
          (headers?.Authorization as string | undefined),
      );
    }
    return Promise.reject(error);
  },
);

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {ReturnMessage?: string; message?: string} | undefined;
    return data?.ReturnMessage ?? data?.message ?? error.message ?? 'Something went wrong';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong';
};
