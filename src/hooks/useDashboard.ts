import { useCallback, useEffect, useMemo, useState } from 'react';
import { getErrorMessage } from '../services/api';
import { fetchProjectSummaries, restoreProject, type DataSource } from '../services/projectService';
import type { ProjectSummary } from '../types/project';
import { useAuth } from './useAuth';

const RECENT_LIMIT = 3;

export function useDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [source, setSource] = useState<DataSource>('mock');
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!user) return;
      setLoading(true);
      setError(null);
      try {
        const result = await fetchProjectSummaries(user.id, user.username, signal);
        if (signal?.aborted) return;
        setProjects(result.projects);
        setSource(result.source);
      } catch (err) {
        if (signal?.aborted) return;
        setError(getErrorMessage(err, 'Não foi possível carregar o painel.'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [user],
  );

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [user, load]);

  const reload = useCallback(() => load(), [load]);

  const derived = useMemo(() => {
    const byRecent = (a: ProjectSummary, b: ProjectSummary) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    const active = projects.filter((project) => !project.archived).sort(byRecent);
    const archived = projects
      .filter((project) => project.archived)
      .sort((a, b) => Date.parse(b.archivedAt ?? b.updatedAt) - Date.parse(a.archivedAt ?? a.updatedAt));
    const ownedCount = active.filter((project) => project.role === 'OWNER').length;

    return {
      active,
      archived,
      recent: active.slice(0, RECENT_LIMIT),
      ownedCount,
      memberCount: active.length - ownedCount,
      lastOpened: active[0] ?? null,
    };
  }, [projects]);

  const restore = useCallback(
    async (projectId: string) => {
      if (!user) return;
      setError(null);
      setRestoringId(projectId);
      try {
        if (source === 'api') await restoreProject(projectId);
        setProjects((current) =>
          current.map((project) =>
            project.id === projectId
              ? { ...project, archived: false, archivedAt: undefined, color: 'blue', updatedAt: new Date().toISOString() }
              : project,
          ),
        );
      } catch (err) {
        setError(getErrorMessage(err, 'Não foi possível restaurar o projeto. Tente novamente.'));
      } finally {
        setRestoringId(null);
      }
    },
    [source, user],
  );

  return { user, loading, source, error, restoringId, restore, reload, ...derived };
}
