import { useCallback, useMemo } from 'react';
import { useBoard } from './useBoard';
import type { Task } from '../types/task';

/**
 * Hook auxiliar para operações relacionadas a tarefas.
 * Extrai dados e funções do BoardContext sem duplicar estado.
 */
export function useTasks() {
  const {
    columns,
    addTask,
    updateTask,
    archiveTask,
    moveTask,
    reorderTask,
  } = useBoard();

  /** Retorna as tarefas de uma coluna específica, ordenadas por posição. */
  const getTasksByColumn = useCallback(
    (columnId: string): Task[] => {
      const col = columns.find((c) => c.id === columnId);
      if (!col) return [];
      return [...col.tasks].sort((a, b) => a.position - b.position);
    },
    [columns],
  );

  /** Encontra uma tarefa pelo ID em qualquer coluna. */
  const getTaskById = useCallback(
    (taskId: string): Task | undefined => {
      for (const col of columns) {
        const task = col.tasks.find((t) => t.id === taskId);
        if (task) return task;
      }
      return undefined;
    },
    [columns],
  );

  /** Lista todas as tarefas de todas as colunas. */
  const allTasks = useMemo<Task[]>(
    () => columns.flatMap((col) => col.tasks),
    [columns],
  );

  return {
    allTasks,
    getTasksByColumn,
    getTaskById,
    addTask,
    updateTask,
    archiveTask,
    moveTask,
    reorderTask,
  };
}
