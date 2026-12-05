import { Platform } from 'react-native';

import type { Sensors } from './sensors';

export type Status = 'Safe' | 'Warning' | 'Danger';

export type Prediction = {
  status: Status;
  class_id: number;
  rsl_minutes: number;
  rsl_human: string;
  confidence: number | null;
  probabilities: Partial<Record<Status, number>> | null;
  sensors: Sensors;
  timestamp: string;
  mock: boolean;
  /** Inputs outside the data the model was trained on. */
  out_of_range: string[];
};

export type Reading = Prediction & { id: number; source: 'manual' | 'simulation' | 'sensor' };

// The Android emulator reaches the host computer through 10.0.2.2.
const fallbackUrl = Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || fallbackUrl).replace(/\/+$/, '');

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuth(token: string | null, handleUnauthorized: (() => void) | null = null) {
  authToken = token;
  onUnauthorized = handleUnauthorized;
}

async function request<T>(path: string, body?: object, method = body ? 'POST' : 'GET'): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const headers: Record<string, string> = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 && authToken) onUnauthorized?.();
      const detail = (await response.json().catch(() => null))?.detail;
      const message = Array.isArray(detail)
        ? detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join('\n')
        : detail;
      throw new Error(message || `Request failed (${response.status}).`);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    if (error instanceof TypeError || (error as Error).name === 'AbortError') {
      throw new Error(`Cannot reach the API at ${API_BASE_URL}.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export type Category = 'Meat' | 'Vegetables' | 'Fruit';
export type BatchStatus = 'Fresh' | 'Warning' | 'Spoiled' | 'Pending';

export type Batch = {
  serial: string;
  name: string;
  category: Category;
  fridge_id: number;
  fridge_name: string;
  weight_kg: number | null;
  received: string | null;
  status: BatchStatus;
  status_source: 'ai' | 'recorded' | 'none';
  reading: Prediction | null;
  camera: boolean;
  added_by_user: boolean;
};

export type Fridge = {
  id: number;
  name: string;
  category: Category;
  temperature: number;
  humidity: number;
  limit: number;
  high: boolean;
  connected: boolean;
  read_at: string;
  batch_count: number;
};

export type Alert = {
  id: string;
  kind: 'temperature' | 'warning' | 'spoiled';
  title: string;
  subtitle: string;
  body: string;
  at: string;
  batch: string | null;
  fridge_id: number | null;
};

export type Insight = {
  id: string;
  severity: 'Critical' | 'Warning' | 'Normal';
  at: string;
  title: string;
  product: string;
  batch: string;
  summary: string;
  action: string;
  weight?: string | null;
  location?: string;
  happened?: string;
  why?: string;
  steps?: string[];
  advice?: string;
  peak?: string;
  reviewed_by: string | null;
  inspection: 'passed' | 'failed' | null;
};

export type Note = {
  id: string;
  type: string;
  at: string;
  title: string;
  detail: string;
  message: string;
  insight: string | null;
  read: boolean;
};

export type Inventory = {
  batches: Batch[];
  fridges: Fridge[];
  alerts: Alert[];
  insights: Insight[];
  notifications: Note[];
  synced_at: string;
};

export type NewBatch = {
  serial: string;
  name: string;
  category: Category;
  weight_kg: number;
  received: string;
  fridge_id: number;
};

export type FridgeRequest = {
  category: Category;
  capacity_l: 250 | 500 | 1000;
  location: string;
  email: string;
  notes: string;
};

export type Account = { token: string; email: string; name: string };

export const api = {
  predict: (sensors: Sensors) => request<Prediction>('/predict', sensors),
  saveReading: (sensors: Sensors, source: Reading['source']) =>
    request<Reading>('/readings', { ...sensors, source }),
  history: (limit = 100) => request<{ items: Reading[]; total: number }>(`/history?limit=${limit}`),

  signIn: (email: string, password: string) => request<Account>('/auth/sign-in', { email, password }),
  signOut: () => request<void>('/auth/sign-out', undefined, 'POST'),
  forgot: (email: string) => request<{ preview_token: string | null }>('/auth/forgot', { email }),
  resetPassword: (token: string, password: string) => request<void>('/auth/reset', { token, password }),

  inventory: () => request<Inventory>('/inventory'),
  addBatch: (batch: NewBatch) => request<Batch>('/batches', batch),
  addBatchReading: (serial: string, sensors: Sensors, source: Reading['source']) =>
    request<Batch>(`/batches/${encodeURIComponent(serial)}/readings`, { ...sensors, source }),
  review: (id: string, inspection: Insight['inspection']) =>
    request<Insight>(`/insights/${encodeURIComponent(id)}/review`, { inspection }),
  readNotification: (id: string) =>
    request<void>(`/notifications/${encodeURIComponent(id)}/read`, undefined, 'POST'),
  readAllNotifications: () => request<void>('/notifications/read', undefined, 'POST'),
  requestFridge: (body: FridgeRequest) => request<{ id: string; status: string }>('/fridge-requests', body),
};
