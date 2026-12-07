import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, isApiUnavailableError } from '../services/api';
import {
  addMember as addMemberRequest,
  getMockProjectMembers,
  isMockProjectId,
  listMembers,
  removeMember as removeMemberRequest,
  transferOwnership as transferOwnershipRequest,
  updateMemberRole as updateMemberRoleRequest,
  type DataSource,
} from '../services/projectService';
import type {
  AddProjectMemberInput,
  AssignableProjectRole,
  ProjectMember,
} from '../types/project';
import { useAuth } from './useAuth';

export function useProjectMembers(projectId: string | undefined) {
  const { user } = useAuth();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [source, setSource] = useState<DataSource>('api');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generation = useRef(0);

  const reload = useCallback(async () => {
    if (!projectId) {
      setMembers([]);
      return;
    }

    const current = ++generation.current;
    setLoading(true);
    setError('');

    if (isMockProjectId(projectId)) {
      setMembers(
        getMockProjectMembers(
          projectId,
          user?.id ?? 'mock-user',
          user?.username ?? 'Visitante',
        ),
      );
      setSource('mock');
      setLoading(false);
      return;
    }

    try {
      const items = await listMembers(projectId);
      if (current !== generation.current) return;
      setMembers(items);
      setSource('api');
    } catch (err) {
      if (current !== generation.current) return;
      if (isApiUnavailableError(err)) {
        setMembers(
          getMockProjectMembers(
            projectId,
            user?.id ?? 'mock-user',
            user?.username ?? 'Visitante',
          ),
        );
        setSource('mock');
        setError('');
      } else {
        setError(getErrorMessage(err, 'Não foi possível carregar os participantes.'));
      }
    } finally {
      if (current === generation.current) {
        setLoading(false);
      }
    }
  }, [projectId, user]);

  useEffect(() => {
    void reload();
    return () => {
      generation.current++;
    };
  }, [reload]);

  const addMember = useCallback(
    async (
      input: AddProjectMemberInput,
      profile?: { username: string; email: string },
    ) => {
      if (!projectId) return;
      setBusy(true);
      setError('');

      try {
        if (source === 'mock') {
          const mockMember: ProjectMember = {
            id: input.userId,
            userId: input.userId,
            username: profile?.username ?? input.userId,
            email: profile?.email ?? '',
            role: input.role,
            joinedAt: new Date().toISOString(),
          };
          setMembers((prev) => [...prev, mockMember]);
          return;
        }

        await addMemberRequest(projectId, input);
        await reload();
      } catch (err) {
        const message = getErrorMessage(err, 'Não foi possível adicionar o participante.');
        setError(message);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [projectId, reload, source],
  );

  const updateMemberRole = useCallback(
    async (userId: string, role: AssignableProjectRole) => {
      if (!projectId) return;
      setBusy(true);
      setError('');

      try {
        if (source !== 'mock') {
          await updateMemberRoleRequest(projectId, userId, role);
        }
        setMembers((prev) =>
          prev.map((member) =>
            member.userId === userId || member.id === userId
              ? { ...member, role }
              : member,
          ),
        );
      } catch (err) {
        const message = getErrorMessage(err, 'Não foi possível alterar o papel do participante.');
        setError(message);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [projectId, source],
  );

  const removeMember = useCallback(
    async (userId: string) => {
      if (!projectId) return;
      setBusy(true);
      setError('');

      try {
        if (source !== 'mock') {
          await removeMemberRequest(projectId, userId);
        }
        setMembers((prev) =>
          prev.filter((member) => member.userId !== userId && member.id !== userId),
        );
      } catch (err) {
        const message = getErrorMessage(err, 'Não foi possível remover o participante.');
        setError(message);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [projectId, source],
  );

  const transferOwnership = useCallback(
    async (newOwnerId: string) => {
      if (!projectId) return;
      setBusy(true);
      setError('');

      try {
        if (source !== 'mock') {
          await transferOwnershipRequest(projectId, newOwnerId);
          await reload();
          return;
        }
        setMembers((prev) =>
          prev.map((member) => {
            if (member.userId === newOwnerId || member.id === newOwnerId) {
              return { ...member, role: 'OWNER' };
            }
            if (member.role === 'OWNER') {
              return { ...member, role: 'ADMIN' };
            }
            return member;
          }),
        );
      } catch (err) {
        const message = getErrorMessage(err, 'Não foi possível transferir a propriedade.');
        setError(message);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [projectId, reload, source],
  );

  return {
    members,
    source,
    loading,
    busy,
    error,
    reload,
    addMember,
    updateMemberRole,
    removeMember,
    transferOwnership,
  };
}
