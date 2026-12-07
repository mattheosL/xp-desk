import { useCallback, useMemo } from 'react';
import { useBoard } from './useBoard';
import type { Task } from '../types/task';

export function useTasks() {
  const {
    columns,
    addTask,
    updateTask,
    saveTaskChecklist,
    archiveTask,
    restoreTask,
    moveTask,
    reorderTask,
    loadTaskSubtasks,
    addSubtask,
    updateSubtaskDescription,
    toggleSubtask,
    deleteSubtask,
    convertSubtaskToTask,
  } = useBoard();

  const getTasksByColumn = useCallback(
    (columnId: string): Task[] => {
      const col = columns.find((c) => c.id === columnId);
      if (!col) return [];
      return [...col.tasks].sort((a, b) => a.position - b.position);
    },
    [columns],
  );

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
    saveTaskChecklist,
    archiveTask,
    restoreTask,
    moveTask,
    reorderTask,
    loadTaskSubtasks,
    addSubtask,
    updateSubtaskDescription,
    toggleSubtask,
    deleteSubtask,
    convertSubtaskToTask,
  };
}
