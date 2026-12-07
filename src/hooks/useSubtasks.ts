import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BoardContext } from '../contexts/BoardContext';
import { getErrorMessage } from '../services/api';
import * as subtaskService from '../services/subtaskService';
import type { ConvertSubtaskToTaskInput, SubTask } from '../types/task';

export function useSubtasks(taskId: string | undefined) {
  const boardContext = useContext(BoardContext);

  const boardTask = useMemo(() => {
    if (!boardContext || !taskId) return undefined;
    for (const col of boardContext.columns) {
      const found = col.tasks.find((t) => t.id === taskId);
      if (found) return found;
    }
    return undefined;
  }, [boardContext, taskId]);

  const [standaloneSubtasks, setStandaloneSubtasks] = useState<SubTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const subtasks = boardTask ? (boardTask.checklist ?? []) : standaloneSubtasks;

  const reload = useCallback(async () => {
    if (!taskId) {
      setStandaloneSubtasks([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (boardContext && boardTask) {
        await boardContext.loadTaskSubtasks(taskId);
      } else {
        const items = await subtaskService.listSubtasks(taskId);
        setStandaloneSubtasks(items);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao carregar subtarefas.'));
    } finally {
      setLoading(false);
    }
  }, [boardContext, boardTask, taskId]);

  useEffect(() => {
    if (!boardTask && taskId) {
      void reload();
    }
  }, [boardTask, taskId, reload]);

  const addSubtask = useCallback(
    async (description: string) => {
      if (!taskId) return;
      const clean = description.trim();
      if (!clean) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          await boardContext.addSubtask(taskId, clean);
          return;
        }
        const position = standaloneSubtasks.length;
        const id = await subtaskService.createSubtask({
          taskId,
          description: clean,
          position,
        });
        setStandaloneSubtasks((prev) => [
          ...prev,
          { id, taskId, title: clean, completed: false, position },
        ]);
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao adicionar subtarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, standaloneSubtasks.length, taskId],
  );

  const updateDescription = useCallback(
    async (subtaskId: string, description: string) => {
      if (!taskId) return;
      const clean = description.trim();
      if (!clean) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          await boardContext.updateSubtaskDescription(taskId, subtaskId, clean);
          return;
        }
        await subtaskService.updateSubtaskDescription(subtaskId, clean);
        setStandaloneSubtasks((prev) =>
          prev.map((item) => (item.id === subtaskId ? { ...item, title: clean } : item)),
        );
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao editar subtarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, taskId],
  );

  const toggleSubtask = useCallback(
    async (subtaskId: string) => {
      if (!taskId) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          await boardContext.toggleSubtask(taskId, subtaskId);
          return;
        }
        const result = await subtaskService.toggleSubtask(subtaskId);
        setStandaloneSubtasks((prev) =>
          prev.map((item) =>
            item.id === subtaskId ? { ...item, completed: result.completed } : item,
          ),
        );
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao atualizar subtarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, taskId],
  );

  const setCompleted = useCallback(
    async (subtaskId: string, completed: boolean) => {
      if (!taskId) return;
      const existing = subtasks.find((s) => s.id === subtaskId);
      if (existing && existing.completed === completed) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          const next = subtasks.map((item) =>
            item.id === subtaskId ? { ...item, completed } : item,
          );
          await boardContext.saveTaskChecklist(taskId, next);
          return;
        }
        await subtaskService.updateSubtaskCompletion(subtaskId, completed);
        setStandaloneSubtasks((prev) =>
          prev.map((item) =>
            item.id === subtaskId ? { ...item, completed } : item,
          ),
        );
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao atualizar conclusão da subtarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, subtasks, taskId],
  );

  const removeSubtask = useCallback(
    async (subtaskId: string) => {
      if (!taskId) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          await boardContext.deleteSubtask(taskId, subtaskId);
          return;
        }
        await subtaskService.deleteSubtask(subtaskId);
        setStandaloneSubtasks((prev) => prev.filter((item) => item.id !== subtaskId));
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao excluir subtarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, taskId],
  );

  const convertToTask = useCallback(
    async (input: ConvertSubtaskToTaskInput) => {
      if (!taskId) return;
      setBusy(true);
      setError('');
      try {
        if (boardContext && boardTask) {
          await boardContext.convertSubtaskToTask(taskId, input);
          return;
        }
        await subtaskService.convertSubtaskToTask(input);
        setStandaloneSubtasks((prev) =>
          prev.filter((item) => item.id !== input.subtaskId),
        );
      } catch (err) {
        const msg = getErrorMessage(err, 'Erro ao converter subtarefa em tarefa.');
        setError(msg);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [boardContext, boardTask, taskId],
  );

  const progress = useMemo(() => {
    const done = subtasks.filter((item) => item.completed).length;
    const total = subtasks.length;
    return {
      done,
      total,
      percent: total ? Math.round((done / total) * 100) : 0,
    };
  }, [subtasks]);

  return {
    subtasks,
    progress,
    loading,
    busy,
    error,
    reload,
    addSubtask,
    updateDescription,
    toggleSubtask,
    setCompleted,
    removeSubtask,
    convertToTask,
  };
}
