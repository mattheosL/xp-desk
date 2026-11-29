import type { Task } from './task';

// ---------------------------------------------------------------------------
// Column (task_group na API)
// ---------------------------------------------------------------------------

export interface Column {
  id: string;
  name: string;
  boardId: string;
  position: number;
  isArchived: boolean;
  tasks: Task[];
}

/** Alias mantido para compatibilidade com componentes existentes (ex.: Column.tsx). */
export type BoardColumn = Column;

// ---------------------------------------------------------------------------
// Board (quadro)
// ---------------------------------------------------------------------------

export interface Board {
  id: string;
  name: string;
  colorHex: string;
  projectId: string;
  isArchived: boolean;
  columns: Column[];
}

// ---------------------------------------------------------------------------
// Inputs para criação e atualização via API
// ---------------------------------------------------------------------------

export interface CreateBoardInput {
  name: string;
  projectId: string;
  colorHex?: string;
}

export interface UpdateBoardInput {
  name?: string;
  colorHex?: string;
}

export interface CreateColumnInput {
  name: string;
  boardId: string;
  position?: number;
}

export interface UpdateColumnInput {
  name: string;
}

export interface MoveColumnInput {
  newPosition: number;
  boardId: string;
}
