import { request } from './api';
import type {
  ConvertSubtaskToTaskInput,
  CreateSubtaskInput,
  SubTask,
} from '../types/task';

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
    taskId: raw.taskId ? String(raw.taskId) : undefined,
    title: raw.description ?? raw.title ?? '',
    completed: Boolean(raw.completed ?? raw.isCompleted ?? false),
    position: raw.position ?? fallbackPosition,
    createdAt: raw.createdAt,
  };
}

export async function listSubtasks(taskId: string): Promise<SubTask[]> {
  const response = await request<RawSubtaskResponse[]>(
    `/api/v1/subtasks/task/${encodeURIComponent(taskId)}`,
  );

  if (!Array.isArray(response)) return [];

  return response
    .map((item, index) => normalizeSubtask(item, index))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export async function createSubtask(input: CreateSubtaskInput): Promise<string> {
  const id = await request<string>('/api/v1/subtasks', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return String(id);
}

export function updateSubtaskDescription(subtaskId: string, description: string): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}/description`, {
    method: 'PATCH',
    body: JSON.stringify({ description }),
  });
}

export function updateSubtaskCompletion(subtaskId: string, completed: boolean): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}/completion`, {
    method: 'PATCH',
    body: JSON.stringify({ completed }),
  });
}

export async function toggleSubtask(
  subtaskId: string,
): Promise<{ id: string; completed: boolean }> {
  const response = await request<{ id?: string; isCompleted?: boolean; completed?: boolean }>(
    `/api/v1/subtasks/${encodeURIComponent(subtaskId)}/toggle`,
    { method: 'PATCH' },
  );

  return {
    id: String(response?.id ?? subtaskId),
    completed: Boolean(response?.completed ?? response?.isCompleted ?? false),
  };
}

export function deleteSubtask(subtaskId: string): Promise<void> {
  return request<void>(`/api/v1/subtasks/${encodeURIComponent(subtaskId)}`, {
    method: 'DELETE',
  });
}

export function convertSubtaskToTask(input: ConvertSubtaskToTaskInput): Promise<void> {
  return request<void>('/api/v1/subtasks/conversion', {
    method: 'POST',
    body: JSON.stringify({
      subtaskId: input.subtaskId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueDate: input.dueDate ?? undefined,
    }),
  });
}
