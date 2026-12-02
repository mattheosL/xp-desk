import type { AuthResponse, AuthUser, ChangePasswordInput, UpdateUserInput } from '../types/user';
import { ApiError, request } from './api';

// O backend ainda não tem autenticação: o "login simulado" busca o usuário
// pelo e-mail (GET /api/v1/users/search) e o id dele vira o header X-User-Id.
// A senha NÃO é conferida pelo backend.
export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  // Remove "mailto:" de e-mails colados a partir de links.
  const email = input.email.trim().replace(/^mailto:/i, '');
  let data: AuthResponse;
  try {
    data = await request<AuthResponse>(
      `/api/v1/users/search?email=${encodeURIComponent(email)}`,
      { method: 'GET' },
      false,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new ApiError('E-mail não cadastrado.', 404);
    }
    throw error;
  }

  if (!data?.id) {
    throw new Error('O backend não devolveu os dados do usuário.');
  }

  return data;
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

// ── User management ──

export async function updateUser(
  userId: string,
  input: UpdateUserInput,
): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/v1/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/v1/users/${userId}/password`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function activateUser(userId: string): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/v1/users/${userId}/active`, {
    method: 'PATCH',
  });
}

export function sessionToUser(response: AuthResponse): AuthUser {
  return {
    id: String(response.id),
    username: response.username,
    email: response.email,
  };
}
