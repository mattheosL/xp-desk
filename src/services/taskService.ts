import { request } from './api';
import type { Task, CreateTaskInput, UpdateTaskInput } from '../types/task';

// ---------------------------------------------------------------------------
// Task Service — chamadas à API REST para tarefas/cards (/api/v1/tasks)
//
// Rotas confirmadas na documentação da API do repositório (if-project API):
//   POST  /api/v1/tasks               -> 201 sem corpo
//   PUT   /api/v1/tasks/{id}          -> 200 { id, title, description, isAchived }
//   PATCH /api/v1/tasks/{id}/archived -> 204
//   PATCH /api/v1/tasks/{id}/activate -> 204
// (Os antigos caminhos /task foram normalizados para /api/v1/tasks no backend.)
// ---------------------------------------------------------------------------

interface UpdateTaskApiResponse {
  id?: string;
  title?: string;
  description?: string;
  isAchived?: boolean;
  isArchived?: boolean;
}

/**
 * Criar uma nova tarefa (card) em uma coluna (task_group).
 * Nota: POST /api/v1/tasks retorna 201 sem corpo na versão documentada;
 * quando a resposta vier vazia, geramos um ID temporário local até recarregar.
 */
export async function createTask(
  data: CreateTaskInput,
  position = 0,
): Promise<Task> {
  const response = await request<Partial<Task> | undefined>('/api/v1/tasks', {
    method: 'POST',
    body: JSON.stringify({
      taskGroupId: data.taskGroupId,
      title: data.title,
      description: data.description,
      priority: 'MEDIUM',
      position,
    }),
  });

  return {
    id: response?.id ?? crypto.randomUUID(),
    title: response?.title ?? data.title,
    description: response?.description ?? data.description,
    columnId: response?.columnId ?? data.taskGroupId,
    position: response?.position ?? position,
    priority: response?.priority ?? 'medium',
    assignee: response?.assignee ?? null,
    dueDate: response?.dueDate ?? null,
    isArchived: response?.isArchived ?? false,
    checklist: Array.isArray(response?.checklist) ? response.checklist : [],
  };
}

/** Atualizar título e descrição de uma tarefa. */
export async function updateTask(
  id: string,
  data: UpdateTaskInput,
): Promise<UpdateTaskApiResponse> {
  const response = await request<UpdateTaskApiResponse>(
    `/api/v1/tasks/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(data),
    },
  );

  return {
    id: response?.id ?? id,
    title: response?.title ?? data.title,
    description: response?.description ?? data.description,
    isArchived: response?.isArchived ?? response?.isAchived ?? false,
  };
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
