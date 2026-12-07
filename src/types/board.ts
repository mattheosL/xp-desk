import type { Task } from './task';

export interface Column {
  id: string;
  name: string;
  boardId: string;
  position: number;
  isArchived: boolean;
  tasks: Task[];
}

export type BoardColumn = Column;

export interface Board {
  id: string;
  name: string;
  colorHex: string;
  projectId: string;
  isArchived: boolean;
  columns: Column[];
}

export interface CreateBoardInput {
  name: string;
  projectId: string;
  colorHex?: string;
}

export interface UpdateBoardInput {
  name?: string;
  colorHex?: string;
}

export interface DuplicateBoardInput {
  newBoardName: string;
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
