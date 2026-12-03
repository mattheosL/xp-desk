import { request } from './api';
import type { SubTask } from '../types/task';

export interface RawSubtaskResponse {
  id?: string;
  taskId?: string;
  description?: string;
  title?: string;
  position?: number;
  completed?: boolean;
  isCompleted?: boolean;
  createdAt?: string;
}

export function normalizeSubtask(raw: RawSubtaskResponse, fallbackPosition = 0): SubTask {
  return {
    id: String(raw.id ?? ''),
    title: raw.description ?? raw.title ?? '',
    completed: Boolean(raw.completed ?? raw.isCompleted ?? false),
    position: raw.position ?? fallbackPosition,
  };
}

/** Lista subtarefas (checklist) de um card. */
export async function listSubtasks(taskId: string): Promise<SubTask[]> {
  const response = await request<RawSubtaskResponse[]>(
    `/api/v1/subtasks/task-groups/${encodeURIComponent(taskId)}`,
  );

  if (!Array.isArray(response)) return [];

  return response
    .map((item, index) => normalizeSubtask(item, index))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

/** Cria uma subtarefa e retorna o UUID gerado pelo backend. */
export async function createSubtask(input: {
  taskId: string;
  description: string;
  position: number;
}): Promise<string> {
  const id = await request<string>('/api/v1/subtasks', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return String(id);
}

/** Atualiza a descrição de uma subtarefa. */
export function updateSubtaskDescription(subtaskId: string, description: string): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}/description`, {
    method: 'PATCH',
    body: JSON.stringify({ description }),
  });
}

/** Atualiza o status de conclusão de uma subtarefa. */
export function updateSubtaskCompletion(subtaskId: string, completed: boolean): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}/completion`, {
    method: 'PATCH',
    body: JSON.stringify({ completed }),
  });
}

/** Alterna o status de conclusão de uma subtarefa sem corpo. */
export function toggleSubtask(
  subtaskId: string,
): Promise<{ id: string; isCompleted?: boolean; completed?: boolean }> {
  return request<{ id: string; isCompleted?: boolean; completed?: boolean }>(
    `/api/v1/subtasks/${encodeURIComponent(subtaskId)}/toggle`,
    { method: 'PATCH' },
  );
}

/** Exclui uma subtarefa permanentemente. */
export function deleteSubtask(subtaskId: string): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}`, {
    method: 'DELETE',
  });
}
