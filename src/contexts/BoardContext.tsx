import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Board, Column, CreateColumnInput } from '../types/board';
import type {
  AssigneeOption,
  ConvertSubtaskToTaskInput,
  CreateTaskInput,
  SubTask,
  Task,
  UpdateTaskInput,
} from '../types/task';

import { getErrorMessage, isApiUnavailableError } from '../services/api';
import * as boardService from '../services/boardService';
import * as columnService from '../services/columnService';
import * as subtaskService from '../services/subtaskService';
import * as taskService from '../services/taskService';
import type { DataSource } from '../services/projectService';

import { MOCK_BOARD } from '../mocks/kanbanMock';

type BoardMeta = Omit<Board, 'columns'>;

export interface BoardContextValue {
  board: Board | null;
  columns: Column[];
  loading: boolean;
  error: string | null;
  dataSource: DataSource | null;
  clearError: () => void;

  loadBoard: (boardId: string) => Promise<void>;

  addColumn: (data: CreateColumnInput) => Promise<void>;
  renameColumn: (id: string, name: string) => Promise<void>;
  archiveColumn: (id: string) => Promise<void>;
  deleteColumn: (id: string) => Promise<void>;
  moveColumn: (id: string, newPosition: number) => Promise<void>;

  addTask: (columnId: string, data: CreateTaskInput) => Promise<Task>;
  updateTask: (id: string, data: UpdateTaskInput) => Promise<Task>;
  saveTaskChecklist: (id: string, checklist: SubTask[]) => Promise<SubTask[]>;
  archiveTask: (id: string) => Promise<void>;
  restoreTask: (id: string) => Promise<void>;
  moveTask: (
    taskId: string,
    fromColumnId: string,
    toColumnId: string,
    newPosition: number,
  ) => Promise<void>;
  reorderTask: (columnId: string, taskId: string, newPosition: number) => Promise<void>;

  loadTaskSubtasks: (taskId: string) => Promise<SubTask[]>;
  addSubtask: (taskId: string, description: string) => Promise<SubTask>;
  updateSubtaskDescription: (
    taskId: string,
    subtaskId: string,
    description: string,
  ) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  deleteSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  convertSubtaskToTask: (taskId: string, input: ConvertSubtaskToTaskInput) => Promise<void>;
}

function reindex<T extends { position: number }>(items: T[]): T[] {
  return items.map((item, index) =>
    item.position === index ? item : { ...item, position: index },
  );
}

function clampIndex(index: number, length: number): number {
  return Math.max(0, Math.min(index, length));
}

function resolveTaskAssignee(
  task: Task,
  membersById: Map<string, string>,
  previousTask?: Task,
): Task {
  if (!task.assigneeId) {
    return task.assignee && previousTask?.assigneeId ? { ...task, assignee: null } : task;
  }
  const username = membersById.get(task.assigneeId);
  if (username) {
    return username !== task.assignee ? { ...task, assignee: username } : task;
  }
  if (!task.assignee && previousTask?.assigneeId === task.assigneeId && previousTask.assignee) {
    return { ...task, assignee: previousTask.assignee };
  }
  return task;
}

function normalizeLoadedColumns(
  rawColumns: Column[] | undefined,
  boardId: string,
  membersById: Map<string, string>,
): Column[] {
  if (!Array.isArray(rawColumns)) return [];

  return rawColumns
    .filter((c) => !c.isArchived)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((col, colIndex) => ({
      ...col,
      boardId: col.boardId || boardId,
      position: col.position ?? colIndex,
      isArchived: col.isArchived ?? false,
      tasks: Array.isArray(col.tasks)
        ? col.tasks
            .filter((t) => !t.isArchived)
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map((t, taskIndex) =>
              resolveTaskAssignee(
                {
                  ...t,
                  columnId: t.columnId || col.id,
                  position: t.position ?? taskIndex,
                  priority: t.priority ?? 'medium',
                  assigneeId: t.assigneeId ?? null,
                  assignee: t.assignee ?? null,
                  dueDate: t.dueDate ?? null,
                  isArchived: t.isArchived ?? false,
                  checklist: Array.isArray(t.checklist) ? t.checklist : [],
                },
                membersById,
              ),
            )
        : [],
    }));
}

async function syncSubtasksWithApi(
  taskId: string,
  current: SubTask[],
  next: SubTask[],
): Promise<SubTask[]> {
  const nextIds = new Set(next.map((item) => item.id));
  const currentById = new Map(current.map((item) => [item.id, item]));

  for (const item of current) {
    if (!nextIds.has(item.id) && !item.id.startsWith('local-st-')) {
      await subtaskService.deleteSubtask(item.id);
    }
  }

  const synced: SubTask[] = [];
  for (let index = 0; index < next.length; index++) {
    const item = next[index];
    const existing = currentById.get(item.id);

    if (!existing || item.id.startsWith('local-st-')) {
      const createdId = await subtaskService.createSubtask({
        taskId,
        description: item.title,
        position: index,
      });
      if (item.completed) {
        await subtaskService.updateSubtaskCompletion(createdId, true);
      }
      synced.push({ ...item, id: createdId, taskId, position: index });
      continue;
    }

    if (existing.title !== item.title) {
      await subtaskService.updateSubtaskDescription(item.id, item.title);
    }
    if (existing.completed !== item.completed) {
      await subtaskService.updateSubtaskCompletion(item.id, item.completed);
    }
    synced.push({ ...item, taskId, position: index });
  }

  return synced;
}

const BoardContext = createContext<BoardContextValue | undefined>(undefined);

export function BoardProvider({
  children,
  members = [],
}: {
  children: ReactNode;
  members?: AssigneeOption[];
}) {
  const [boardMeta, setBoardMeta] = useState<BoardMeta | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<DataSource | null>(null);

  const membersById = useMemo(
    () => new Map(members.map((member) => [member.id, member.username])),
    [members],
  );
  const membersByIdRef = useRef(membersById);
  membersByIdRef.current = membersById;

  useEffect(() => {
    if (!membersById.size) return;
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        tasks: col.tasks.map((task) => resolveTaskAssignee(task, membersById)),
      })),
    );
  }, [membersById]);

  const columnsRef = useRef<Column[]>(columns);
  columnsRef.current = columns;

  const boardMetaRef = useRef<BoardMeta | null>(boardMeta);
  boardMetaRef.current = boardMeta;

  const dataSourceRef = useRef<DataSource | null>(dataSource);
  dataSourceRef.current = dataSource;

  const clearError = useCallback(() => setError(null), []);

  const board = useMemo<Board | null>(
    () => (boardMeta ? { ...boardMeta, columns } : null),
    [boardMeta, columns],
  );

  const loadBoard = useCallback(async (boardId: string) => {
    setLoading(true);
    setError(null);

    if (boardId.startsWith('mock-')) {
      setBoardMeta({
        id: MOCK_BOARD.id,
        name: MOCK_BOARD.name,
        colorHex: MOCK_BOARD.colorHex,
        projectId: MOCK_BOARD.projectId,
        isArchived: MOCK_BOARD.isArchived,
      });
      setColumns(MOCK_BOARD.columns);
      setDataSource('mock');
      setLoading(false);
      return;
    }

    try {
      const boardData = await boardService.getBoard(boardId);
      const cols = normalizeLoadedColumns(
        boardData.columns,
        boardId,
        membersByIdRef.current,
      );

      setBoardMeta({
        id: boardData.id || boardId,
        name: boardData.name,
        colorHex: boardData.colorHex || '#ebecf0',
        projectId: boardData.projectId ?? '',
        isArchived: boardData.isArchived ?? false,
      });
      setColumns(cols);
      setDataSource('api');
    } catch (err) {
      if (isApiUnavailableError(err)) {
        console.warn(
          '[BoardContext] API indisponível ao carregar quadro; usando dados simulados (mock):',
          err instanceof Error ? err.message : err,
        );
        setBoardMeta({
          id: MOCK_BOARD.id,
          name: MOCK_BOARD.name,
          colorHex: MOCK_BOARD.colorHex,
          projectId: MOCK_BOARD.projectId,
          isArchived: MOCK_BOARD.isArchived,
        });
        setColumns(MOCK_BOARD.columns);
        setDataSource('mock');
        setError(null);
      } else {
        setBoardMeta(null);
        setColumns([]);
        setDataSource('api');
        setError(getErrorMessage(err, 'Erro ao carregar quadro.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const addColumn = useCallback(async (data: CreateColumnInput) => {
    setError(null);
    const nextPosition = data.position ?? columnsRef.current.length;

    try {
      let newCol: Column;

      if (dataSourceRef.current === 'mock') {
        newCol = {
          id: `mock-col-${crypto.randomUUID()}`,
          name: data.name,
          boardId: data.boardId,
          position: nextPosition,
          isArchived: false,
          tasks: [],
        };
      } else {
        const created = await columnService.createColumn({
          ...data,
          position: nextPosition,
        });
        newCol = {
          id: created.id || crypto.randomUUID(),
          name: created.name || data.name,
          boardId: created.boardId || data.boardId,
          position: created.position ?? nextPosition,
          isArchived: false,
          tasks: Array.isArray(created.tasks) ? created.tasks : [],
        };
      }

      setColumns((prev) => reindex([...prev, newCol]));
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao criar coluna.'));
      throw err;
    }
  }, []);

  const renameColumn = useCallback(async (id: string, name: string) => {
    setError(null);
    try {
      if (dataSourceRef.current !== 'mock') {
        await columnService.updateColumn(id, { name });
      }
      setColumns((prev) =>
        prev.map((col) => (col.id === id ? { ...col, name } : col)),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao renomear coluna.'));
      throw err;
    }
  }, []);

  const archiveColumnFn = useCallback(async (id: string) => {
    setError(null);
    try {
      if (dataSourceRef.current !== 'mock') {
        await columnService.archiveColumn(id);
      }
      setColumns((prev) => reindex(prev.filter((col) => col.id !== id)));
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao arquivar coluna.'));
      throw err;
    }
  }, []);

  const deleteColumnFn = useCallback(async (id: string) => {
    setError(null);
    try {
      if (dataSourceRef.current !== 'mock') {
        await columnService.deleteColumn(id);
      }
      setColumns((prev) => reindex(prev.filter((col) => col.id !== id)));
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao excluir coluna.'));
      throw err;
    }
  }, []);

  const moveColumnFn = useCallback(
    async (id: string, newPosition: number) => {
      setError(null);
      const previousColumns = columnsRef.current;
      const idx = previousColumns.findIndex((c) => c.id === id);
      if (idx === -1) return;

      const finalPosition = clampIndex(newPosition, Math.max(0, previousColumns.length - 1));
      if (idx === finalPosition) return;

      const targetCol = previousColumns[idx];
      const boardId = targetCol.boardId || boardMetaRef.current?.id;

      const updated = [...previousColumns];
      const [moved] = updated.splice(idx, 1);
      updated.splice(finalPosition, 0, moved);
      setColumns(reindex(updated));

      if (dataSourceRef.current === 'mock') return;

      try {
        await columnService.moveColumn(id, finalPosition, boardId);
      } catch (err) {
        setColumns(previousColumns);
        setError(getErrorMessage(err, 'Erro ao mover coluna.'));
        if (boardMetaRef.current?.id) {
          void loadBoard(boardMetaRef.current.id);
        }
        throw err;
      }
    },
    [loadBoard],
  );

  const addTask = useCallback(
    async (columnId: string, data: CreateTaskInput): Promise<Task> => {
      setError(null);
      const targetColumn = columnsRef.current.find((c) => c.id === columnId);
      const nextPosition = targetColumn ? targetColumn.tasks.length : 0;

      try {
        if (dataSourceRef.current === 'mock') {
          const createdTask: Task = {
            id: `mock-task-${crypto.randomUUID()}`,
            title: data.title,
            description: data.description,
            columnId,
            position: nextPosition,
            priority: data.priority ?? 'medium',
            assigneeId: data.assigneeId ?? null,
            assignee: data.assignee ?? null,
            dueDate: data.dueDate ?? null,
            isArchived: false,
            checklist: data.checklist ?? [],
          };

          setColumns((prev) =>
            prev.map((col) =>
              col.id === columnId ? { ...col, tasks: [...col.tasks, createdTask] } : col,
            ),
          );
          return createdTask;
        }

        const saved = await taskService.createTask(
          {
            ...data,
            taskGroupId: data.taskGroupId || columnId,
          },
          nextPosition,
        );

        let createdTask = resolveTaskAssignee(
          {
            ...saved,
            columnId: saved.columnId || columnId,
            position: saved.position ?? nextPosition,
            checklist: saved.checklist ?? [],
          },
          membersByIdRef.current,
        );

        setColumns((prev) =>
          prev.map((col) =>
            col.id === columnId ? { ...col, tasks: [...col.tasks, createdTask] } : col,
          ),
        );

        if (data.checklist?.length) {
          const syncedChecklist = await syncSubtasksWithApi(saved.id, [], data.checklist);
          createdTask = { ...createdTask, checklist: syncedChecklist };
          setColumns((prev) =>
            prev.map((col) =>
              col.id === columnId
                ? {
                    ...col,
                    tasks: col.tasks.map((t) => (t.id === createdTask.id ? createdTask : t)),
                  }
                : col,
            ),
          );
        }

        return createdTask;
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao criar tarefa.'));
        throw err;
      }
    },
    [],
  );

  const updateTaskFn = useCallback(
    async (id: string, data: UpdateTaskInput): Promise<Task> => {
      setError(null);
      const currentTask = columnsRef.current
        .flatMap((col) => col.tasks)
        .find((task) => task.id === id);

      try {
        if (dataSourceRef.current === 'mock') {
          const updatedTask: Task = {
            ...(currentTask ?? {
              id,
              columnId: '',
              position: 0,
              priority: 'medium',
              assignee: null,
              dueDate: null,
              isArchived: false,
            }),
            title: data.title,
            description: data.description,
            priority: data.priority ?? currentTask?.priority ?? 'medium',
            assigneeId: data.assigneeId !== undefined ? data.assigneeId : currentTask?.assigneeId,
            assignee: data.assignee !== undefined ? data.assignee : (currentTask?.assignee ?? null),
            dueDate: data.dueDate !== undefined ? data.dueDate : (currentTask?.dueDate ?? null),
            checklist: data.checklist ?? currentTask?.checklist ?? [],
          };

          setColumns((prev) =>
            prev.map((col) => ({
              ...col,
              tasks: col.tasks.map((t) => (t.id === id ? updatedTask : t)),
            })),
          );
          return updatedTask;
        }

        const saved = await taskService.updateTask(id, data);
        let updatedTask = resolveTaskAssignee(
          {
            ...(currentTask ?? {}),
            ...saved,
            checklist: currentTask?.checklist ?? saved.checklist ?? [],
          },
          membersByIdRef.current,
          currentTask,
        );

        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) => (t.id === id ? updatedTask : t)),
          })),
        );

        if (data.checklist !== undefined) {
          const syncedChecklist = await syncSubtasksWithApi(
            id,
            currentTask?.checklist ?? [],
            data.checklist,
          );
          updatedTask = { ...updatedTask, checklist: syncedChecklist };
          setColumns((prev) =>
            prev.map((col) => ({
              ...col,
              tasks: col.tasks.map((t) => (t.id === id ? updatedTask : t)),
            })),
          );
        }

        return updatedTask;
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao atualizar tarefa.'));
        throw err;
      }
    },
    [],
  );

  const saveTaskChecklist = useCallback(
    async (id: string, nextChecklist: SubTask[]): Promise<SubTask[]> => {
      setError(null);
      const currentTask = columnsRef.current
        .flatMap((col) => col.tasks)
        .find((task) => task.id === id);
      const previousChecklist = currentTask?.checklist ?? [];

      try {
        const synced =
          dataSourceRef.current === 'mock'
            ? nextChecklist.map((item, idx) => ({ ...item, taskId: id, position: idx }))
            : await syncSubtasksWithApi(id, previousChecklist, nextChecklist);

        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) => (t.id === id ? { ...t, checklist: synced } : t)),
          })),
        );
        return synced;
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao atualizar subtarefas.'));
        throw err;
      }
    },
    [],
  );

  const loadTaskSubtasks = useCallback(async (taskId: string): Promise<SubTask[]> => {
    const currentTask = columnsRef.current
      .flatMap((col) => col.tasks)
      .find((t) => t.id === taskId);

    if (dataSourceRef.current === 'mock') {
      return currentTask?.checklist ?? [];
    }

    try {
      const items = await subtaskService.listSubtasks(taskId);
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tasks: col.tasks.map((t) => (t.id === taskId ? { ...t, checklist: items } : t)),
        })),
      );
      return items;
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao carregar subtarefas.'));
      throw err;
    }
  }, []);

  const addSubtaskFn = useCallback(
    async (taskId: string, description: string): Promise<SubTask> => {
      setError(null);
      const currentTask = columnsRef.current
        .flatMap((col) => col.tasks)
        .find((t) => t.id === taskId);
      const position = currentTask?.checklist?.length ?? 0;

      try {
        const id =
          dataSourceRef.current === 'mock'
            ? `local-st-${crypto.randomUUID()}`
            : await subtaskService.createSubtask({ taskId, description, position });

        const created: SubTask = {
          id,
          taskId,
          title: description,
          completed: false,
          position,
        };

        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) =>
              t.id === taskId ? { ...t, checklist: [...(t.checklist ?? []), created] } : t,
            ),
          })),
        );
        return created;
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao adicionar subtarefa.'));
        throw err;
      }
    },
    [],
  );

  const updateSubtaskDescriptionFn = useCallback(
    async (taskId: string, subtaskId: string, description: string) => {
      setError(null);
      try {
        if (dataSourceRef.current !== 'mock' && !subtaskId.startsWith('local-st-')) {
          await subtaskService.updateSubtaskDescription(subtaskId, description);
        }
        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    checklist: (t.checklist ?? []).map((item) =>
                      item.id === subtaskId ? { ...item, title: description } : item,
                    ),
                  }
                : t,
            ),
          })),
        );
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao atualizar subtarefa.'));
        throw err;
      }
    },
    [],
  );

  const toggleSubtaskFn = useCallback(async (taskId: string, subtaskId: string) => {
    setError(null);
    const currentTask = columnsRef.current
      .flatMap((col) => col.tasks)
      .find((t) => t.id === taskId);
    const currentItem = currentTask?.checklist?.find((item) => item.id === subtaskId);
    const optimisticCompleted = !(currentItem?.completed ?? false);

    try {
      let nextCompleted = optimisticCompleted;
      if (dataSourceRef.current !== 'mock' && !subtaskId.startsWith('local-st-')) {
        const result = await subtaskService.toggleSubtask(subtaskId);
        nextCompleted = result.completed;
      }
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tasks: col.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  checklist: (t.checklist ?? []).map((item) =>
                    item.id === subtaskId ? { ...item, completed: nextCompleted } : item,
                  ),
                }
              : t,
          ),
        })),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao alternar subtarefa.'));
      throw err;
    }
  }, []);

  const deleteSubtaskFn = useCallback(async (taskId: string, subtaskId: string) => {
    setError(null);
    try {
      if (dataSourceRef.current !== 'mock' && !subtaskId.startsWith('local-st-')) {
        await subtaskService.deleteSubtask(subtaskId);
      }
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tasks: col.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  checklist: (t.checklist ?? [])
                    .filter((item) => item.id !== subtaskId)
                    .map((item, idx) => ({ ...item, position: idx })),
                }
              : t,
          ),
        })),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao excluir subtarefa.'));
      throw err;
    }
  }, []);

  const convertSubtaskToTaskFn = useCallback(
    async (taskId: string, input: ConvertSubtaskToTaskInput) => {
      setError(null);
      try {
        if (dataSourceRef.current === 'mock') {
          setColumns((prev) =>
            prev.map((col) => ({
              ...col,
              tasks: col.tasks.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      checklist: (t.checklist ?? []).filter((s) => s.id !== input.subtaskId),
                    }
                  : t,
              ),
            })),
          );
          return;
        }
        await subtaskService.convertSubtaskToTask(input);
        if (boardMetaRef.current?.id) {
          await loadBoard(boardMetaRef.current.id);
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao converter subtarefa em tarefa.'));
        throw err;
      }
    },
    [loadBoard],
  );

  const archiveTaskFn = useCallback(async (id: string) => {
    setError(null);
    try {
      if (dataSourceRef.current !== 'mock') {
        await taskService.archiveTask(id);
      }
      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tasks: reindex(col.tasks.filter((t) => t.id !== id)),
        })),
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao arquivar tarefa.'));
      throw err;
    }
  }, []);

  const restoreTaskFn = useCallback(
    async (id: string) => {
      setError(null);
      try {
        if (dataSourceRef.current !== 'mock') {
          await taskService.activateTask(id);
          if (boardMetaRef.current?.id) {
            await loadBoard(boardMetaRef.current.id);
          }
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Erro ao restaurar tarefa.'));
        throw err;
      }
    },
    [loadBoard],
  );

  const commitMove = useCallback(
    async (
      taskId: string,
      fromColumnId: string,
      toColumnId: string,
      newPosition: number,
    ) => {
      setError(null);
      const previousColumns = columnsRef.current;

      const sourceCol = previousColumns.find((col) => col.id === fromColumnId);
      const targetCol = previousColumns.find((col) => col.id === toColumnId);
      const movingTask = sourceCol?.tasks.find((t) => t.id === taskId);
      if (!sourceCol || !targetCol || !movingTask) return;

      const targetWithoutTask =
        fromColumnId === toColumnId
          ? sourceCol.tasks.filter((t) => t.id !== taskId)
          : targetCol.tasks;

      const finalPosition = clampIndex(newPosition, targetWithoutTask.length);
      if (
        fromColumnId === toColumnId &&
        sourceCol.tasks.findIndex((t) => t.id === taskId) === finalPosition
      ) {
        return;
      }

      const optimisticColumns = previousColumns.map((col) => {
        if (fromColumnId === toColumnId && col.id === fromColumnId) {
          const updatedTasks = [...targetWithoutTask];
          updatedTasks.splice(finalPosition, 0, movingTask);
          return { ...col, tasks: reindex(updatedTasks) };
        }
        if (col.id === fromColumnId) {
          return { ...col, tasks: reindex(col.tasks.filter((t) => t.id !== taskId)) };
        }
        if (col.id === toColumnId) {
          const updatedTasks = [...col.tasks];
          updatedTasks.splice(finalPosition, 0, { ...movingTask, columnId: toColumnId });
          return { ...col, tasks: reindex(updatedTasks) };
        }
        return col;
      });

      setColumns(optimisticColumns);

      if (dataSourceRef.current === 'mock') return;

      try {
        const confirmed = await taskService.moveTask(taskId, toColumnId, finalPosition);
        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    columnId: confirmed.columnId || toColumnId,
                    position: confirmed.position ?? finalPosition,
                  }
                : t,
            ),
          })),
        );
      } catch (err) {
        setColumns(previousColumns);
        setError(getErrorMessage(err, 'Erro ao mover tarefa.'));
        if (boardMetaRef.current?.id) {
          void loadBoard(boardMetaRef.current.id);
        }
        throw err;
      }
    },
    [loadBoard],
  );

  const reorderTask = useCallback(
    (columnId: string, taskId: string, newPosition: number) =>
      commitMove(taskId, columnId, columnId, newPosition),
    [commitMove],
  );

  const moveTask = useCallback(
    (
      taskId: string,
      fromColumnId: string,
      toColumnId: string,
      newPosition: number,
    ) => commitMove(taskId, fromColumnId, toColumnId, newPosition),
    [commitMove],
  );

  const value = useMemo<BoardContextValue>(
    () => ({
      board,
      columns,
      loading,
      error,
      dataSource,
      clearError,
      loadBoard,
      addColumn,
      renameColumn,
      archiveColumn: archiveColumnFn,
      deleteColumn: deleteColumnFn,
      moveColumn: moveColumnFn,
      addTask,
      updateTask: updateTaskFn,
      saveTaskChecklist,
      archiveTask: archiveTaskFn,
      restoreTask: restoreTaskFn,
      moveTask,
      reorderTask,
      loadTaskSubtasks,
      addSubtask: addSubtaskFn,
      updateSubtaskDescription: updateSubtaskDescriptionFn,
      toggleSubtask: toggleSubtaskFn,
      deleteSubtask: deleteSubtaskFn,
      convertSubtaskToTask: convertSubtaskToTaskFn,
    }),
    [
      board,
      columns,
      loading,
      error,
      dataSource,
      clearError,
      loadBoard,
      addColumn,
      renameColumn,
      archiveColumnFn,
      deleteColumnFn,
      moveColumnFn,
      addTask,
      updateTaskFn,
      saveTaskChecklist,
      archiveTaskFn,
      restoreTaskFn,
      moveTask,
      reorderTask,
      loadTaskSubtasks,
      addSubtaskFn,
      updateSubtaskDescriptionFn,
      toggleSubtaskFn,
      deleteSubtaskFn,
      convertSubtaskToTaskFn,
    ],
  );

  return (
    <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
  );
}

export { BoardContext };
