import { request } from './api';
import type {
  Column,
  CreateColumnInput,
  UpdateColumnInput,
} from '../types/board';

// ---------------------------------------------------------------------------
// Column Service — chamadas à API REST para colunas (/api/v1/task-groups)
//
// Rotas confirmadas na documentação da API (if-project API):
//   POST   /api/v1/task-groups
//   PATCH  /api/v1/task-groups/{task_group_id}/rename
//   PATCH  /api/v1/task-groups/{task_group_id}/move
//   PATCH  /api/v1/task-groups/{task_group_id}/archive
//   DELETE /api/v1/task-groups/{task_group_id}
// ---------------------------------------------------------------------------

interface RawColumnIdResponse {
  id?: string;
  name?: string;
  boardId?: string;
  position?: number;
  isArchived?: boolean;
  tasks?: Column['tasks'];
}

/** Criar uma nova coluna (task_group). */
export async function createColumn(data: CreateColumnInput): Promise<Column> {
  const position = data.position ?? 0;
  const response = await request<RawColumnIdResponse>('/api/v1/task-groups', {
    method: 'POST',
    body: JSON.stringify({
      name: data.name,
      position,
      boardId: data.boardId,
    }),
  });

  return {
    id: response?.id ?? '',
    name: response?.name ?? data.name,
    boardId: response?.boardId ?? data.boardId,
    position: response?.position ?? position,
    isArchived: response?.isArchived ?? false,
    tasks: Array.isArray(response?.tasks) ? response.tasks : [],
  };
}

/** Atualizar o nome de uma coluna. */
export async function updateColumn(
  id: string,
  data: UpdateColumnInput,
): Promise<{ id: string }> {
  const response = await request<RawColumnIdResponse>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/rename`,
    {
      method: 'PATCH',
      body: JSON.stringify({ name: data.name }),
    },
  );
  return { id: response?.id ?? id };
}

/** Mover uma coluna para uma nova posição. */
export async function moveColumn(
  id: string,
  position: number,
  boardId?: string,
): Promise<{ id: string }> {
  const payload: { newPosition: number; boardId?: string } = {
    newPosition: position,
  };
  if (boardId) {
    payload.boardId = boardId;
  }

  const response = await request<RawColumnIdResponse>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/move`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return { id: response?.id ?? id };
}

/** Arquivar uma coluna. */
export async function archiveColumn(id: string): Promise<void> {
  await request<RawColumnIdResponse | void>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/archive`,
    {
      method: 'PATCH',
    },
  );
}

/** Excluir uma coluna permanentemente. */
export async function deleteColumn(id: string): Promise<void> {
  await request<RawColumnIdResponse | void>(
    `/api/v1/task-groups/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  );
}
