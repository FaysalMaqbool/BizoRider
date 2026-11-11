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

apiClient.interceptors.response.use(
  response => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      onUnauthorized?.();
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
