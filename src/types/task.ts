// ---------------------------------------------------------------------------
// Task — Representa um card no quadro Kanban
// ---------------------------------------------------------------------------

export type TaskPriority = 'low' | 'medium' | 'high';

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  columnId: string;
  position: number;

  /** @TODO integrar com API quando endpoint de listagem/edição suportar prioridade */
  priority: TaskPriority;

  /** @TODO integrar com API quando endpoint de listagem/edição suportar responsável */
  assignee: string | null;

  /** @TODO integrar com API quando endpoint de listagem/edição suportar prazo (ISO 8601) */
  dueDate: string | null;

  isArchived: boolean;

  /** @TODO integrar com API de subtasks (/api/v1/subtasks) quando estiver conectada ao quadro */
  checklist?: SubTask[];
}

// ---------------------------------------------------------------------------
// Inputs para criação e atualização via API
// ---------------------------------------------------------------------------

/**
 * Campos do card que a API documentada ainda não recebe.
 * São mantidos só no estado do BoardContext (ver TODOs lá).
 */
export interface TaskLocalFields {
  priority?: TaskPriority;
  assignee?: string | null;
  dueDate?: string | null;
  checklist?: SubTask[];
}

/** Campos básicos enviados em POST /api/v1/tasks (+ campos locais opcionais) */
export interface CreateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
  taskGroupId: string;
}

/** Campos aceitos por PUT /api/v1/tasks/{id} (+ campos locais opcionais) */
export interface UpdateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
}
