import { request } from './api';
import type {
  Board,
  Column,
  CreateBoardInput,
  UpdateBoardInput,
} from '../types/board';

// ---------------------------------------------------------------------------
// Board Service — chamadas à API REST para quadros (/api/v1/boards)
// ---------------------------------------------------------------------------

interface RawBoardResponse {
  id?: string;
  newBoardId?: string;
  name?: string;
  colorHex?: string;
  hexColor?: string;
  color?: string;
  projectId?: string;
  isArchived?: boolean;
  columns?: Column[];
}

function normalizeBoard(
  raw: RawBoardResponse,
  fallback: Partial<Board> = {},
): Board {
  return {
    id: raw.id ?? raw.newBoardId ?? fallback.id ?? '',
    name: raw.name ?? fallback.name ?? '',
    colorHex:
      raw.colorHex ??
      raw.hexColor ??
      raw.color ??
      fallback.colorHex ??
      '#ebecf0',
    projectId: raw.projectId ?? fallback.projectId ?? '',
    isArchived: raw.isArchived ?? fallback.isArchived ?? false,
    columns: Array.isArray(raw.columns) ? raw.columns : (fallback.columns ?? []),
  };
}

/** Listar todos os quadros de um projeto. */
export async function listBoards(projectId: string): Promise<Board[]> {
  const response = await request<
    RawBoardResponse[] | { boards: RawBoardResponse[] }
  >(`/api/v1/boards/project/${encodeURIComponent(projectId)}`);

  const items = Array.isArray(response)
    ? response
    : Array.isArray(response?.boards)
      ? response.boards
      : [];

  return items.map((item) => normalizeBoard(item, { projectId }));
}

/** Buscar um quadro pelo ID. */
export async function getBoard(boardId: string): Promise<Board> {
  const response = await request<RawBoardResponse>(
    `/api/v1/boards/${encodeURIComponent(boardId)}`,
  );
  return normalizeBoard(response, { id: boardId });
}

/** Criar um novo quadro. */
export async function createBoard(data: CreateBoardInput): Promise<Board> {
  const response = await request<RawBoardResponse>('/api/v1/boards', {
    method: 'POST',
    body: JSON.stringify({
      name: data.name,
      projectId: data.projectId,
    }),
  });

  return normalizeBoard(response ?? {}, {
    name: data.name,
    projectId: data.projectId,
    colorHex: data.colorHex ?? '#ebecf0',
  });
}

/** Atualizar nome e/ou cor de um quadro. */
export async function updateBoard(
  id: string,
  data: UpdateBoardInput,
): Promise<Board> {
  const payload: { name?: string; color?: string } = {};
  if (data.name !== undefined) payload.name = data.name;
  if (data.colorHex !== undefined) payload.color = data.colorHex;

  const response = await request<RawBoardResponse>(
    `/api/v1/boards/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );

  return normalizeBoard(response ?? {}, {
    id,
    name: data.name,
    colorHex: data.colorHex,
  });
}

/** Excluir um quadro. */
export function deleteBoard(id: string): Promise<void> {
  return request<void>(`/api/v1/boards/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/** Duplicar um quadro existente. */
export async function duplicateBoard(
  id: string,
  newBoardName = 'Cópia do quadro',
): Promise<Board> {
  const response = await request<RawBoardResponse>(
    `/api/v1/boards/${encodeURIComponent(id)}/duplicate`,
    {
      method: 'POST',
      body: JSON.stringify({ newBoardName }),
    },
  );

  return normalizeBoard(response ?? {}, { name: newBoardName });
}
