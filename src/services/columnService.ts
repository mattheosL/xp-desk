import { request } from './api';
import type {
  Column,
  CreateColumnInput,
  UpdateColumnInput,
} from '../types/board';

interface RawColumnResponse {
  id?: string;
  name?: string;
  boardId?: string;
  position?: number;
  isArchived?: boolean;
  tasks?: Column['tasks'];
}

export async function listColumnsByBoard(boardId: string): Promise<Column[]> {
  const response = await request<RawColumnResponse[]>(
    `/api/v1/task-groups/board/${encodeURIComponent(boardId)}`,
  );

  if (!Array.isArray(response)) return [];

  return response
    .map((col, idx) => ({
      id: String(col.id ?? ''),
      name: col.name ?? '',
      boardId: String(col.boardId ?? boardId),
      position: col.position ?? idx,
      isArchived: Boolean(col.isArchived ?? false),
      tasks: Array.isArray(col.tasks) ? col.tasks : [],
    }))
    .sort((a, b) => a.position - b.position);
}

export async function createColumn(data: CreateColumnInput): Promise<Column> {
  const position = data.position ?? 0;
  const response = await request<RawColumnResponse>('/api/v1/task-groups', {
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

export async function updateColumn(
  id: string,
  data: UpdateColumnInput,
): Promise<{ id: string }> {
  const response = await request<RawColumnResponse>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/rename`,
    {
      method: 'PATCH',
      body: JSON.stringify({ name: data.name }),
    },
  );
  return { id: response?.id ?? id };
}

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

  const response = await request<RawColumnResponse>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/move`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return { id: response?.id ?? id };
}

export async function archiveColumn(id: string): Promise<void> {
  await request<RawColumnResponse | void>(
    `/api/v1/task-groups/${encodeURIComponent(id)}/archive`,
    {
      method: 'PATCH',
    },
  );
}

export async function deleteColumn(id: string): Promise<void> {
  await request<RawColumnResponse | void>(
    `/api/v1/task-groups/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  );
}
