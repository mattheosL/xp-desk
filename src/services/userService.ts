import type {
  AuthResponse,
  AuthUser,
  ChangePasswordInput,
  UpdateUserInput,
  UserSummary,
} from '../types/user';
import { request } from './api';

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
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
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  await request<void>(
    '/api/v1/auth/logout',
    {
      method: 'POST',
      headers,
      body: refreshToken ? JSON.stringify({ refreshToken }) : undefined,
    },
    !accessToken,
  );
}

export async function createUser(input: {
  username: string;
  email: string;
  password: string;
}): Promise<{ id: string }> {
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

export function searchUsers(query?: string): Promise<UserSummary[]> {
  const trimmed = query?.trim();
  const suffix = trimmed ? `?query=${encodeURIComponent(trimmed)}` : '';
  return request<UserSummary[]>(`/api/v1/users${suffix}`);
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
