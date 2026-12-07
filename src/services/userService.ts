import type {
  AuthResponse,
  AuthUser,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateUserInput,
  UserSummary,
} from '../types/user';
import { ApiError, refreshSessionTokens, request } from './api';

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const email = input.email.trim().replace(/^mailto:/i, '');
  const data = await request<AuthResponse>(
    '/api/v1/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password: input.password }) },
    false,
  );

  if (!data?.id || !data.accessToken) {
    throw new Error('O backend autenticou, mas não devolveu os dados esperados.');
  }

  return data;
}

export async function logoutUser(
  accessToken?: string | null,
  refreshToken?: string | null,
): Promise<void> {
  const sendLogout = async (token: string, refresh?: string | null) => {
    await request<void>(
      '/api/v1/auth/logout',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: refresh ? JSON.stringify({ refreshToken: refresh }) : undefined,
      },
      false,
    );
  };

  if (accessToken) {
    try {
      await sendLogout(accessToken, refreshToken);
      return;
    } catch (err) {
      if (!(err instanceof ApiError && err.isUnauthorized && refreshToken)) {
        throw err;
      }
    }
  }

  if (refreshToken) {
    const renewed = await refreshSessionTokens(refreshToken);
    await sendLogout(renewed.accessToken, renewed.refreshToken ?? refreshToken);
  }
}

export async function createUser(input: RegisterInput): Promise<{ id: string }> {
  const created = await request<{ id: string | number }>(
    '/api/v1/users',
    { method: 'POST', body: JSON.stringify(input) },
    false,
  );

  if (created?.id === undefined || created.id === null || String(created.id).trim() === '') {
    throw new Error('O backend criou a conta, mas não devolveu um identificador.');
  }

  return { id: String(created.id) };
}

export function getCurrentUser(): Promise<UserSummary> {
  return request<UserSummary>('/api/v1/users/me');
}

export interface SearchUsersOptions {
  page?: number;
  size?: number;
  signal?: AbortSignal;
}

export function searchUsers(
  query?: string,
  options: SearchUsersOptions = {},
): Promise<UserSummary[]> {
  const params = new URLSearchParams();
  const trimmed = query?.trim();
  if (trimmed) {
    params.set('query', trimmed);
  }
  if (options.page !== undefined) {
    params.set('page', String(options.page));
  }
  if (options.size !== undefined) {
    params.set('size', String(options.size));
  }
  const qs = params.toString();
  return request<UserSummary[]>(
    `/api/v1/users${qs ? `?${qs}` : ''}`,
    { signal: options.signal },
  );
}

export async function updateUser(input: UpdateUserInput): Promise<{ id: string }> {
  return request<{ id: string }>('/api/v1/users/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function changePassword(input: ChangePasswordInput): Promise<{ id: string }> {
  return request<{ id: string }>('/api/v1/users/me/password', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function activateUser(userId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/v1/users/${encodeURIComponent(userId)}/active`, {
    method: 'PATCH',
  });
}

export function sessionToUser(response: Pick<AuthUser, 'id' | 'username' | 'email'>): AuthUser {
  return {
    id: String(response.id),
    username: response.username,
    email: response.email,
  };
}
