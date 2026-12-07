import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, isApiUnavailableError } from '../services/api';
import {
  buildMockProjects,
  getProjectById,
  listArchivedProjects,
  listBoards,
  listMembers,
  listProjects,
  type DataSource,
} from '../services/projectService';
import type { Project } from '../types/project';
import { useAuth } from './useAuth';

export function useProjects() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [archived, setArchived] = useState<Project[]>([]);
  const [source, setSource] = useState<DataSource>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const generation = useRef(0);

  const reload = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setError('');

    try {
      const [active, inactive] = await Promise.all([listProjects(), listArchivedProjects()]);

      const enriched = await Promise.all(
        active.map(async (project) => {
          const [detail, boards, members] = await Promise.allSettled([
            getProjectById(project.id),
            listBoards(project.id),
            listMembers(project.id),
          ]);
          return {
            ...project,
            ...(detail.status === 'fulfilled' ? detail.value : {}),
            boardCount:
              boards.status === 'fulfilled'
                ? boards.value.filter((board) => !board.isArchived).length
                : undefined,
            memberCount:
              members.status === 'fulfilled' ? members.value.length : undefined,
          };
        }),
      );

      if (current === generation.current) {
        setProjects(enriched);
        setArchived(inactive);
        setSource('api');
      }
    } catch (e) {
      if (current !== generation.current) return;

      if (isApiUnavailableError(e)) {
        const mock = buildMockProjects(
          user?.id ?? 'mock-user',
          user?.username ?? 'Visitante',
        );
        setProjects(mock.active);
        setArchived(mock.archived);
        setSource('mock');
        setError('');
      } else {
        setError(getErrorMessage(e, 'Erro ao carregar projetos.'));
      }
    } finally {
      if (current === generation.current) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    void reload();
    return () => {
      generation.current++;
    };
  }, [reload]);

  return { projects, archived, source, loading, error, reload };
}
