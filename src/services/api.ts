import { readSession, clearSession } from '../utils/storage';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');


function messageFromBody(body: string, status: number): string {
  if (!body) {
    return `A API retornou HTTP ${status}.`;
  }

  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === 'string' && parsed.trim()) {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const candidate = record.message ?? record.error ?? record.detail;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate;
      }
      const firstString = Object.values(record).find(
        (value) => typeof value === 'string' && value.trim(),
      );
      if (typeof firstString === 'string') {
        return firstString;
      }
    }
  } catch {
    if (body.trim()) {
      return body.trim();
    }
  }

  return `A API retornou HTTP ${status}.`;
}


export async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    // O backend identifica o usuário pelo header X-User-Id (não há JWT).
    const user = readSession();
    if (user && !headers.has('X-User-Id')) {
      headers.set('X-User-Id', user.id);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Confirme se o backend está ativo.',
      0,
    );
  }

  if (response.status === 401 && auth) {
    clearSession();
    window.dispatchEvent(new CustomEvent('auth:expired'));
    throw new ApiError('Sessão expirada. Faça login novamente.', 401);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new ApiError(messageFromBody(body, response.status), response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// VITE_API_URL é só o host (ex.: http://localhost:8080); o prefixo /api/v1 vem aqui.
export const API_BASE_URL: string = `${API_URL}/api/v1`;

export const API_HOST_LABEL: string = import.meta.env.VITE_API_HOST ?? 'localhost:8080';

const REQUEST_TIMEOUT_MS = 4000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  userId?: string;
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', userId, body, signal } = options;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  signal?.addEventListener('abort', () => controller.abort());

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (userId) headers['X-User-Id'] = userId;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiError(`A API respondeu ${response.status}.`, response.status);
    }

    if (response.status === 204) return undefined as T;


    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Não foi possível conectar à API.');
  } finally {
    window.clearTimeout(timeout);
  }
}
