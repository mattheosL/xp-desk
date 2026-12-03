import { request } from './api';
import { normalizeSubtask, type RawSubtaskResponse } from './subtaskService';
import type {
  ApiTaskPriority,
  CreateTaskInput,
  Task,
  TaskPriority,
  UpdateTaskInput,
} from '../types/task';

// ---------------------------------------------------------------------------
// Task Service — chamadas à API REST para tarefas/cards (/api/v1/tasks)
// ---------------------------------------------------------------------------

export interface RawTaskResponse {
  id?: string;
  taskGroupId?: string;
  columnId?: string;
  creatorId?: string | null;
  assigneeId?: string | null;
  assignee?: string | null;
  title?: string;
  description?: string | null;
  priority?: string | null;
  position?: number;
  dueDate?: string | null;
  isArchived?: boolean;
  isAchived?: boolean;
  createdAt?: string;
  subtasks?: RawSubtaskResponse[];
  checklist?: Task['checklist'];
}

export function toUiPriority(priority?: string | null): TaskPriority {
  const normalized = priority?.trim().toLowerCase();
  if (normalized === 'low' || normalized === 'high' || normalized === 'medium') {
    return normalized;
  }
  return 'medium';
}

export function toApiPriority(priority?: TaskPriority): ApiTaskPriority {
  if (priority === 'low') return 'LOW';
  if (priority === 'high') return 'HIGH';
  return 'MEDIUM';
}

export function normalizeTask(
  raw: RawTaskResponse,
  fallback: Partial<Task> = {},
): Task {
  const rawSubtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks.map((item, idx) => normalizeSubtask(item, idx))
    : Array.isArray(raw.checklist)
      ? raw.checklist
      : fallback.checklist ?? [];

  return {
    id: String(raw.id ?? fallback.id ?? ''),
    title: raw.title ?? fallback.title ?? '',
    description: raw.description ?? fallback.description ?? '',
    columnId: String(raw.taskGroupId ?? raw.columnId ?? fallback.columnId ?? ''),
    position: raw.position ?? fallback.position ?? 0,
    priority: toUiPriority(raw.priority ?? fallback.priority),
    creatorId: raw.creatorId ?? fallback.creatorId ?? null,
    assigneeId: raw.assigneeId !== undefined ? raw.assigneeId : (fallback.assigneeId ?? null),
    assignee: raw.assignee !== undefined ? raw.assignee : (fallback.assignee ?? null),
    dueDate: raw.dueDate !== undefined ? raw.dueDate : (fallback.dueDate ?? null),
    isArchived: Boolean(raw.isArchived ?? raw.isAchived ?? fallback.isArchived ?? false),
    createdAt: raw.createdAt ?? fallback.createdAt,
    checklist: rawSubtasks.sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
  };
}

/** Lista tarefas de uma coluna. */
export async function listTasksByColumn(taskGroupId: string): Promise<Task[]> {
  const response = await request<RawTaskResponse[]>(
    `/api/v1/tasks?taskGroupId=${encodeURIComponent(taskGroupId)}`,
  );
  if (!Array.isArray(response)) return [];
  return response.map((item, index) => normalizeTask(item, { columnId: taskGroupId, position: index }));
}

/** Busca uma tarefa específica pelo ID. */
export async function getTask(taskId: string): Promise<Task> {
  const response = await request<RawTaskResponse>(
    `/api/v1/tasks/${encodeURIComponent(taskId)}`,
  );
  return normalizeTask(response, { id: taskId });
}

/** Cria uma nova tarefa (card) em uma coluna e retorna o card persistido com ID definitivo. */
export async function createTask(
  data: CreateTaskInput,
  position?: number,
): Promise<Task> {
  const body: Record<string, unknown> = {
    taskGroupId: data.taskGroupId,
    title: data.title,
    description: data.description,
    priority: toApiPriority(data.priority),
  };

  if (position !== undefined) body.position = position;
  if (data.assigneeId) body.assigneeId = data.assigneeId;
  if (data.dueDate) body.dueDate = data.dueDate;

  const response = await request<RawTaskResponse>('/api/v1/tasks', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return normalizeTask(response ?? {}, {
    title: data.title,
    description: data.description,
    columnId: data.taskGroupId,
    position: position ?? 0,
    priority: data.priority ?? 'medium',
    assigneeId: data.assigneeId ?? null,
    assignee: data.assignee ?? null,
    dueDate: data.dueDate ?? null,
    checklist: data.checklist ?? [],
  });
}

/** Atualiza os campos editáveis de uma tarefa e retorna o card atualizado. */
export async function updateTask(
  id: string,
  data: UpdateTaskInput,
): Promise<Task> {
  const body: Record<string, unknown> = {
    title: data.title,
    description: data.description,
    priority: toApiPriority(data.priority),
    assigneeId: data.assigneeId ?? null,
    dueDate: data.dueDate ?? null,
  };

  const response = await request<RawTaskResponse>(
    `/api/v1/tasks/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    },
  );

  return normalizeTask(response ?? {}, {
    id,
    title: data.title,
    description: data.description,
    priority: data.priority ?? 'medium',
    assigneeId: data.assigneeId ?? null,
    assignee: data.assignee ?? null,
    dueDate: data.dueDate ?? null,
  });
}

/** Move ou reordena um card no quadro via PATCH /api/v1/tasks/{taskId}/move. */
export async function moveTask(
  taskId: string,
  taskGroupId: string,
  newPosition: number,
): Promise<Task> {
  const response = await request<RawTaskResponse>(
    `/api/v1/tasks/${encodeURIComponent(taskId)}/move`,
    {
      method: 'PATCH',
      body: JSON.stringify({ taskGroupId, newPosition }),
    },
  );

  return normalizeTask(response ?? {}, {
    id: taskId,
    columnId: taskGroupId,
    position: newPosition,
  });
}

/** Arquivar uma tarefa. */
export function archiveTask(id: string): Promise<void> {
  return request<void>(`/api/v1/tasks/${encodeURIComponent(id)}/archived`, {
    method: 'PATCH',
  });
}

/** Desarquivar (ativar) uma tarefa. */
export function activateTask(id: string): Promise<void> {
  return request<void>(`/api/v1/tasks/${encodeURIComponent(id)}/activate`, {
    method: 'PATCH',
  });
}
