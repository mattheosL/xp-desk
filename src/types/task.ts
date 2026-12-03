// ---------------------------------------------------------------------------
// Task — Representa um card no quadro Kanban
// ---------------------------------------------------------------------------

export type TaskPriority = 'low' | 'medium' | 'high';
export type ApiTaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
  position?: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  columnId: string;
  position: number;
  priority: TaskPriority;
  creatorId?: string | null;
  assigneeId?: string | null;
  assignee: string | null;
  dueDate: string | null;
  isArchived: boolean;
  createdAt?: string;
  checklist?: SubTask[];
}

export interface AssigneeOption {
  id: string;
  username: string;
}

// ---------------------------------------------------------------------------
// Inputs para criação e atualização via API
// ---------------------------------------------------------------------------

export interface TaskLocalFields {
  priority?: TaskPriority;
  assigneeId?: string | null;
  assignee?: string | null;
  dueDate?: string | null;
  checklist?: SubTask[];
}

/** Campos enviados em POST /api/v1/tasks */
export interface CreateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
  taskGroupId: string;
}

/** Campos enviados em PUT /api/v1/tasks/{id} */
export interface UpdateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
}
