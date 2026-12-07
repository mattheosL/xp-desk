import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, isApiUnavailableError } from '../services/api';
import {
  archiveBoard as archiveBoardRequest,
  createBoard as createBoardRequest,
  deleteBoard as deleteBoardRequest,
  duplicateBoard as duplicateBoardRequest,
  updateBoard as updateBoardRequest,
} from '../services/boardService';
import {
  getMockProjectBoards,
  getMockProjectById,
  getMockProjectMembers,
  isMockProjectId,
  getProjectById,
  listBoards,
  listMembers,
  type DataSource,
} from '../services/projectService';
import type { CreateBoardInput, UpdateBoardInput } from '../types/board';
import type { Project, ProjectBoard, ProjectMember } from '../types/project';
import { useAuth } from './useAuth';

export function useProjectDetails(projectId: string | undefined) {
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [boards, setBoards] = useState<ProjectBoard[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [source, setSource] = useState<DataSource>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const generation = useRef(0);

  const loadMockFallback = useCallback(
    (id: string): boolean => {
      const userId = user?.id ?? 'mock-user';
      const username = user?.username ?? 'Visitante';
      const mockProject = getMockProjectById(id, userId, username);
      if (!mockProject) return false;
      setProject(mockProject);
      setBoards(getMockProjectBoards());
      setMembers(getMockProjectMembers(id, userId, username));
      setSource('mock');
      setError('');
      return true;
    },
    [user],
  );

  const reload = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setError('');

    if (!projectId) {
      setProject(null);
      setBoards([]);
      setMembers([]);
      setError('Projeto inválido.');
      setLoading(false);
      return;
    }

    if (isMockProjectId(projectId)) {
      if (!loadMockFallback(projectId)) {
        setError('Projeto de demonstração não encontrado.');
      }
      setLoading(false);
      return;
    }

    try {
      const [p, b, m] = await Promise.all([
        getProjectById(projectId),
        listBoards(projectId),
        listMembers(projectId),
      ]);
      if (current !== generation.current) return;
      setProject(p);
      setBoards(b);
      setMembers(m);
      setSource('api');
    } catch (err) {
      if (current !== generation.current) return;
      if (isApiUnavailableError(err) && loadMockFallback(projectId)) {
        return;
      }
      if (isApiUnavailableError(err)) {
        // Projeto com UUID real sem resposta da API: permite fallback se usuário abrir o quadro demo
        setProject(null);
        setBoards([]);
        setMembers([]);
      }
      setError(getErrorMessage(err, 'Erro ao carregar projeto.'));
    } finally {
      if (current === generation.current) {
        setLoading(false);
      }
    }
  }, [projectId, loadMockFallback]);

  useEffect(() => {
    void reload();
    return () => {
      generation.current++;
    };
  }, [reload]);

  const createBoard = useCallback(
    async (input: Omit<CreateBoardInput, 'projectId'>) => {
      if (!projectId) throw new Error('Projeto inválido.');

      if (source === 'mock') {
        const created: ProjectBoard = {
          id: `mock-board-${crypto.randomUUID()}`,
          name: input.name,
          colorHex: input.colorHex ?? '#ebecf0',
          isArchived: false,
        };
        setBoards((prev) => [...prev, created]);
        return created;
      }

      const created = await createBoardRequest({
        ...input,
        projectId,
      });
      const boardItem: ProjectBoard = {
        id: created.id,
        name: created.name,
        colorHex: created.colorHex,
        isArchived: created.isArchived,
      };
      setBoards((prev) => [...prev, boardItem]);
      return boardItem;
    },
    [projectId, source],
  );

  const updateBoard = useCallback(
    async (boardId: string, input: UpdateBoardInput) => {
      if (source !== 'mock') {
        await updateBoardRequest(boardId, input);
      }
      setBoards((prev) =>
        prev.map((board) =>
          board.id === boardId
            ? {
                ...board,
                ...(input.name !== undefined ? { name: input.name } : {}),
                ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
              }
            : board,
        ),
      );
    },
    [source],
  );

  const archiveBoard = useCallback(
    async (boardId: string) => {
      if (source !== 'mock') {
        await archiveBoardRequest(boardId);
      }
      setBoards((prev) =>
        prev.map((board) =>
          board.id === boardId ? { ...board, isArchived: true } : board,
        ),
      );
    },
    [source],
  );

  const duplicateBoard = useCallback(
    async (boardId: string, newBoardName: string) => {
      if (source === 'mock') {
        const original = boards.find((b) => b.id === boardId);
        const copy: ProjectBoard = {
          id: `mock-board-${crypto.randomUUID()}`,
          name: newBoardName,
          colorHex: original?.colorHex ?? '#ebecf0',
          isArchived: false,
        };
        setBoards((prev) => [...prev, copy]);
        return copy;
      }

      const duplicated = await duplicateBoardRequest(boardId, newBoardName);
      const boardItem: ProjectBoard = {
        id: duplicated.id,
        name: duplicated.name,
        colorHex: duplicated.colorHex,
        isArchived: duplicated.isArchived,
      };
      setBoards((prev) => [...prev, boardItem]);
      return boardItem;
    },
    [boards, source],
  );

  const deleteBoard = useCallback(
    async (boardId: string) => {
      if (source !== 'mock') {
        await deleteBoardRequest(boardId);
      }
      setBoards((prev) => prev.filter((board) => board.id !== boardId));
    },
    [source],
  );

  return {
    project,
    boards,
    members,
    setMembers,
    source,
    loading,
    error,
    reload,
    createBoard,
    updateBoard,
    archiveBoard,
    duplicateBoard,
    deleteBoard,
  };
}
