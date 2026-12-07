import {
  clearSession,
  readAccessToken,
  readRefreshToken,
  writeAccessToken,
  writeRefreshToken,
  writeSession,
} from '../utils/storage';

export interface ApiErrorPayload {
  status?: number;
  error?: string;
  message?: string;
  timestamp?: string;
  fields?: Record<string, string>;
}

export class ApiError extends Error {
  public readonly fields?: Record<string, string>;
  public readonly error?: string;
  public readonly timestamp?: string;

  constructor(
    message: string,
    public readonly status?: number,
    details?: Pick<ApiErrorPayload, 'fields' | 'error' | 'timestamp'>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.fields = details?.fields;
    this.error = details?.error;
    this.timestamp = details?.timestamp;
  }

  get isNetworkError(): boolean {
    return this.status === undefined || this.status === 0;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isUnprocessable(): boolean {
    return this.status === 422;
  }

  get isServerError(): boolean {
    return typeof this.status === 'number' && this.status >= 500;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

export function isApiUnavailableError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.isNetworkError || err.isServerError;
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return false;
  }
  return err instanceof TypeError;
}

export function getErrorMessage(
  err: unknown,
  fallback = 'Ocorreu um erro inesperado.',
): string {
  if (err instanceof ApiError && err.message.trim()) {
    return err.message;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return fallback;
}

export function getFieldErrors(err: unknown): Record<string, string> {
  if (err instanceof ApiError && err.fields) {
    return err.fields;
  }
  return {};
}

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

const STATUS_FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos. Verifique as informações enviadas.',
  401: 'Sessão expirada. Faça login novamente.',
  403: 'Você não tem permissão para realizar esta ação.',
  404: 'Recurso não encontrado.',
  409: 'Conflito ao salvar os dados. Verifique duplicidades.',
  422: 'Não foi possível processar a operação solicitada.',
  500: 'Erro interno do servidor. Tente novamente mais tarde.',
};

function parseErrorPayload(
  body: string,
  status: number,
): { message: string; details?: Pick<ApiErrorPayload, 'fields' | 'error' | 'timestamp'> } {
  const defaultMessage = STATUS_FALLBACK_MESSAGES[status] ?? `A API retornou HTTP ${status}.`;
  if (!body) {
    return { message: defaultMessage };
  }

  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === 'string' && parsed.trim()) {
      return { message: parsed };
    }
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const fieldsRecord: Record<string, string> = {};
      if (record.fields && typeof record.fields === 'object') {
        for (const [key, value] of Object.entries(record.fields as Record<string, unknown>)) {
          if (typeof value === 'string' && value.trim()) {
            fieldsRecord[key] = value.trim();
          }
        }
      }

      const fieldMessages = Object.values(fieldsRecord);
      const errorLabel = typeof record.error === 'string' ? record.error : undefined;
      const timestamp = typeof record.timestamp === 'string' ? record.timestamp : undefined;
      const candidate = record.message ?? record.error ?? record.detail;
      const details = {
        fields: Object.keys(fieldsRecord).length ? fieldsRecord : undefined,
        error: errorLabel,
        timestamp,
      };

      if (typeof candidate === 'string' && candidate.trim()) {
        return {
          message: fieldMessages.length ? `${candidate}: ${fieldMessages.join(' ')}` : candidate,
          details,
        };
      }
      if (fieldMessages.length) {
        return { message: fieldMessages.join(' '), details };
      }
      const firstString = Object.values(record).find(
        (value): value is string => typeof value === 'string' && value.trim().length > 0,
      );
      if (firstString) {
        return { message: firstString, details };
      }
    }
  } catch {
    if (body.trim()) {
      return { message: body.trim() };
    }
  }

  return { message: defaultMessage };
}

let refreshPromise: Promise<string> | null = null;

export async function refreshSessionTokens(refreshTokenOverride?: string): Promise<{
  accessToken: string;
  refreshToken?: string;
}> {
  const refreshToken = refreshTokenOverride ?? readRefreshToken();
  if (!refreshToken) {
    throw new ApiError('Sessão expirada. Faça login novamente.', 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    throw new ApiError(
      'Não foi possível conectar ao servidor. Confirme se o backend está ativo.',
      0,
    );
  }

  if (!response.ok) {
    if (!refreshTokenOverride) {
      clearSession();
    }
    const body = await response.text().catch(() => '');
    const parsed = parseErrorPayload(body, response.status);
    throw new ApiError(
      response.status === 401 ? 'Sessão expirada. Faça login novamente.' : parsed.message,
      response.status === 400 ? 401 : response.status,
      parsed.details,
    );
  }

  const data = (await response.json()) as {
    id?: string;
    username?: string;
    email?: string;
    accessToken: string;
    refreshToken?: string;
  };

  if (!refreshTokenOverride) {
    writeAccessToken(data.accessToken);
    if (data.refreshToken) {
      writeRefreshToken(data.refreshToken);
    }
    if (data.id && data.username && data.email) {
      writeSession({
        id: String(data.id),
        username: data.username,
        email: data.email,
      });
    }
  }

  return {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
  };
}

async function refreshAccessToken(): Promise<string> {
  const tokens = await refreshSessionTokens();
  return tokens.accessToken;
}

function refreshOnce(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

function expireSession(): never {
  clearSession();
  window.dispatchEvent(new CustomEvent('auth:expired'));
  throw new ApiError('Sessão expirada. Faça login novamente.', 401);
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (auth) {
    let token = readAccessToken();
    if (!token && readRefreshToken()) {
      try {
        token = await refreshOnce();
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          throw err;
        }
        expireSession();
      }
    }
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (err) {
    if (options.signal?.aborted && err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Não foi possível conectar ao servidor. Confirme se o backend está ativo.',
      0,
    );
  }

  if (response.status === 401 && auth && readRefreshToken()) {
    try {
      const newToken = await refreshOnce();
      headers.set('Authorization', `Bearer ${newToken}`);
      response = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        throw err;
      }
      if (options.signal?.aborted && err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      expireSession();
    }
  }

  if (response.status === 401 && auth) {
    expireSession();
  }

  if (!response.ok) {
    const body = await response.text();
    const parsed = parseErrorPayload(body, response.status);
    throw new ApiError(parsed.message, response.status, parsed.details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const API_BASE_URL: string = `${API_URL}/api/v1`;

export const API_HOST_LABEL: string = import.meta.env.VITE_API_HOST ?? 'localhost:8080';

const REQUEST_TIMEOUT_MS = 5000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timeout = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    return await request<T>(`/api/v1${path}`, {
      method,
      headers: { Accept: 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(
        'Tempo limite de conexão com o servidor excedido. Confirme se o backend está ativo.',
        0,
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
