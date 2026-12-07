import type { ProjectRole } from './project';

export type TaskPriority = 'low' | 'medium' | 'high';
export type ApiTaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface SubTask {
  id: string;
  taskId?: string;
  title: string;
  completed: boolean;
  position?: number;
  createdAt?: string;
}

/** Alias compatível com contratos em camelCase/PascalCase. */
export type Subtask = SubTask;

export interface CreateSubtaskInput {
  taskId: string;
  description: string;
  position: number;
}

export interface ConvertSubtaskToTaskInput {
  subtaskId: string;
  title: string;
  description: string;
  priority: ApiTaskPriority;
  dueDate?: string | null;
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
  email?: string;
  role?: ProjectRole;
}

export interface TaskLocalFields {
  priority?: TaskPriority;
  assigneeId?: string | null;
  assignee?: string | null;
  dueDate?: string | null;
  checklist?: SubTask[];
}

export interface CreateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
  taskGroupId: string;
}

export interface UpdateTaskInput extends TaskLocalFields {
  title: string;
  description: string;
}
