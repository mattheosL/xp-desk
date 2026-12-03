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
  CreateTaskInput,
  SubTask,
  Task,
  UpdateTaskInput,
} from '../types/task';

import { ApiError } from '../services/api';
import * as boardService from '../services/boardService';
import * as columnService from '../services/columnService';
import * as subtaskService from '../services/subtaskService';
import * as taskService from '../services/taskService';
import type { DataSource } from '../services/projectService';

import { MOCK_BOARD } from '../mocks/kanbanMock';

// ---------------------------------------------------------------------------
// Tipo do contexto
// ---------------------------------------------------------------------------

type BoardMeta = Omit<Board, 'columns'>;

export interface BoardContextValue {
  // Estado
  board: Board | null;
  columns: Column[];
  loading: boolean;
  error: string | null;
  dataSource: DataSource | null;

  // Quadro
  loadBoard: (boardId: string) => Promise<void>;

  // Colunas
  addColumn: (data: CreateColumnInput) => Promise<void>;
  renameColumn: (id: string, name: string) => Promise<void>;
  archiveColumn: (id: string) => Promise<void>;
  moveColumn: (id: string, newPosition: number) => Promise<void>;

  // Tarefas
  addTask: (columnId: string, data: CreateTaskInput) => Promise<void>;
  updateTask: (id: string, data: UpdateTaskInput) => Promise<void>;
  saveTaskChecklist: (id: string, checklist: SubTask[]) => Promise<void>;
  archiveTask: (id: string) => Promise<void>;
  moveTask: (
    taskId: string,
    fromColumnId: string,
    toColumnId: string,
    newPosition: number,
  ) => Promise<void>;
  reorderTask: (columnId: string, taskId: string, newPosition: number) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Helpers internos
// ---------------------------------------------------------------------------

/** Recalcula o campo `position` sequencialmente para um array de itens. */
function reindex<T extends { position: number }>(items: T[]): T[] {
  return items.map((item, index) =>
    item.position === index ? item : { ...item, position: index },
  );
}

function clampIndex(index: number, length: number): number {
  return Math.max(0, Math.min(index, length));
}

function isApiUnavailableError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status === undefined || err.status === 0 || err.status >= 500;
  }
  return true;
}

function resolveTaskAssignee(task: Task, membersById: Map<string, string>): Task {
  if (!task.assigneeId) return task;
  const username = membersById.get(task.assigneeId);
  return username && username !== task.assignee
    ? { ...task, assignee: username }
    : task;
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
      synced.push({ ...item, id: createdId, position: index });
      continue;
    }

    if (existing.title !== item.title) {
      await subtaskService.updateSubtaskDescription(item.id, item.title);
    }
    if (existing.completed !== item.completed) {
      await subtaskService.updateSubtaskCompletion(item.id, item.completed);
    }
    synced.push({ ...item, position: index });
  }

  return synced;
}

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------

const BoardContext = createContext<BoardContextValue | undefined>(undefined);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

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

  // Refs para evitar closures obsoletas em callbacks estáveis
  const columnsRef = useRef<Column[]>(columns);
  columnsRef.current = columns;

  const boardMetaRef = useRef<BoardMeta | null>(boardMeta);
  boardMetaRef.current = boardMeta;

  const dataSourceRef = useRef<DataSource | null>(dataSource);
  dataSourceRef.current = dataSource;

  // Mantém board.columns sempre sincronizado com columns
  const board = useMemo<Board | null>(
    () => (boardMeta ? { ...boardMeta, columns } : null),
    [boardMeta, columns],
  );

  // ---- loadBoard ----------------------------------------------------------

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
        const message =
          err instanceof Error ? err.message : 'Erro ao carregar quadro.';
        setBoardMeta(null);
        setColumns([]);
        setDataSource('api');
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // ---- Operações de Coluna (Sprint 3) ------------------------------------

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
      const message =
        err instanceof Error ? err.message : 'Erro ao criar coluna.';
      setError(message);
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
      const message =
        err instanceof Error ? err.message : 'Erro ao renomear coluna.';
      setError(message);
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
      const message =
        err instanceof Error ? err.message : 'Erro ao arquivar coluna.';
      setError(message);
      throw err;
    }
  }, []);

  const moveColumnFn = useCallback(async (id: string, newPosition: number) => {
    setError(null);
    const targetCol = columnsRef.current.find((c) => c.id === id);
    const boardId = targetCol?.boardId || boardMetaRef.current?.id;

    try {
      if (dataSourceRef.current !== 'mock') {
        await columnService.moveColumn(id, newPosition, boardId);
      }

      setColumns((prev) => {
        const idx = prev.findIndex((c) => c.id === id);
        if (idx === -1) return prev;

        const updated = [...prev];
        const [moved] = updated.splice(idx, 1);
        const clamped = clampIndex(newPosition, updated.length);
        updated.splice(clamped, 0, moved);
        return reindex(updated);
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao mover coluna.';
      setError(message);
      throw err;
    }
  }, []);

  // ---- Operações de Tarefa (Sprint 4) ------------------------------------

  const addTask = useCallback(
    async (columnId: string, data: CreateTaskInput) => {
      setError(null);
      const targetColumn = columnsRef.current.find((c) => c.id === columnId);
      const nextPosition = targetColumn ? targetColumn.tasks.length : 0;

      try {
        let createdTask: Task;

        if (dataSourceRef.current === 'mock') {
          createdTask = {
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
        } else {
          const saved = await taskService.createTask(
            {
              ...data,
              taskGroupId: data.taskGroupId || columnId,
            },
            nextPosition,
          );
          const syncedChecklist = data.checklist?.length
            ? await syncSubtasksWithApi(saved.id, [], data.checklist)
            : saved.checklist ?? [];

          createdTask = resolveTaskAssignee(
            {
              ...saved,
              checklist: syncedChecklist,
            },
            membersByIdRef.current,
          );
        }

        setColumns((prev) =>
          prev.map((col) => {
            if (col.id !== columnId) return col;
            const newTask: Task = {
              ...createdTask,
              columnId,
              position: createdTask.position ?? col.tasks.length,
            };
            return { ...col, tasks: [...col.tasks, newTask] };
          }),
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Erro ao criar tarefa.';
        setError(message);
        throw err;
      }
    },
    [],
  );

  const updateTaskFn = useCallback(
    async (id: string, data: UpdateTaskInput) => {
      setError(null);
      const currentTask = columnsRef.current
        .flatMap((col) => col.tasks)
        .find((task) => task.id === id);

      try {
        let updatedTask: Task;

        if (dataSourceRef.current === 'mock') {
          updatedTask = {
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
        } else {
          const saved = await taskService.updateTask(id, data);
          const syncedChecklist =
            data.checklist !== undefined
              ? await syncSubtasksWithApi(id, currentTask?.checklist ?? [], data.checklist)
              : (currentTask?.checklist ?? saved.checklist ?? []);

          updatedTask = resolveTaskAssignee(
            {
              ...(currentTask ?? {}),
              ...saved,
              checklist: syncedChecklist,
            },
            membersByIdRef.current,
          );
        }

        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) => (t.id === id ? updatedTask : t)),
          })),
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Erro ao atualizar tarefa.';
        setError(message);
        throw err;
      }
    },
    [],
  );

  const saveTaskChecklist = useCallback(async (id: string, nextChecklist: SubTask[]) => {
    setError(null);
    const currentTask = columnsRef.current
      .flatMap((col) => col.tasks)
      .find((task) => task.id === id);
    const previousChecklist = currentTask?.checklist ?? [];

    try {
      const synced =
        dataSourceRef.current === 'mock'
          ? nextChecklist
          : await syncSubtasksWithApi(id, previousChecklist, nextChecklist);

      setColumns((prev) =>
        prev.map((col) => ({
          ...col,
          tasks: col.tasks.map((t) => (t.id === id ? { ...t, checklist: synced } : t)),
        })),
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao atualizar subtarefas.';
      setError(message);
      throw err;
    }
  }, []);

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
      const message =
        err instanceof Error ? err.message : 'Erro ao arquivar tarefa.';
      setError(message);
      throw err;
    }
  }, []);

  // ---- Movimentação de Tarefas (Sprint 4 — otimista + API) ---------------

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
        const message =
          err instanceof Error ? err.message : 'Erro ao mover tarefa.';
        setColumns(previousColumns);
        setError(message);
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

  // ---- Valor do contexto -------------------------------------------------

  const value = useMemo<BoardContextValue>(
    () => ({
      board,
      columns,
      loading,
      error,
      dataSource,
      loadBoard,
      addColumn,
      renameColumn,
      archiveColumn: archiveColumnFn,
      moveColumn: moveColumnFn,
      addTask,
      updateTask: updateTaskFn,
      saveTaskChecklist,
      archiveTask: archiveTaskFn,
      moveTask,
      reorderTask,
    }),
    [
      board,
      columns,
      loading,
      error,
      dataSource,
      loadBoard,
      addColumn,
      renameColumn,
      archiveColumnFn,
      moveColumnFn,
      addTask,
      updateTaskFn,
      saveTaskChecklist,
      archiveTaskFn,
      moveTask,
      reorderTask,
    ],
  );

  return (
    <BoardContext.Provider value={value}>{children}</BoardContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Export do contexto bruto (para hooks)
// ---------------------------------------------------------------------------

export { BoardContext };
