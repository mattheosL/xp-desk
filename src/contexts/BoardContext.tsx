import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Board, Column, CreateColumnInput } from '../types/board';
import type { Task, CreateTaskInput, UpdateTaskInput, TaskLocalFields } from '../types/task';

import { ApiError } from '../services/api';
import * as boardService from '../services/boardService';
import * as columnService from '../services/columnService';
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
  /** Atualiza só campos locais (ex.: marcar item da checklist) sem chamar a API. */
  patchTaskLocal: (id: string, data: TaskLocalFields) => void;
  archiveTask: (id: string) => Promise<void>;
  moveTask: (
    taskId: string,
    fromColumnId: string,
    toColumnId: string,
    newPosition: number,
  ) => void;
  reorderTask: (columnId: string, taskId: string, newPosition: number) => void;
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

function normalizeLoadedColumns(
  rawColumns: Column[] | undefined,
  boardId: string,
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
            .map((t, taskIndex) => ({
              ...t,
              columnId: t.columnId || col.id,
              position: t.position ?? taskIndex,
              priority: t.priority ?? 'medium',
              assignee: t.assignee ?? null,
              dueDate: t.dueDate ?? null,
              isArchived: t.isArchived ?? false,
              checklist: Array.isArray(t.checklist) ? t.checklist : [],
            }))
        : [],
    }));
}

/** Só os campos de TaskLocalFields que vieram definidos. */
function pickLocalFields(data: TaskLocalFields): TaskLocalFields {
  const local: TaskLocalFields = {};
  if (data.priority !== undefined) local.priority = data.priority;
  if (data.assignee !== undefined) local.assignee = data.assignee;
  if (data.dueDate !== undefined) local.dueDate = data.dueDate;
  if (data.checklist !== undefined) local.checklist = data.checklist;
  return local;
}

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------

const BoardContext = createContext<BoardContextValue | undefined>(undefined);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function BoardProvider({ children }: { children: ReactNode }) {
  const [boardMeta, setBoardMeta] = useState<BoardMeta | null>(null);
  const [columns, setColumns] = useState<Column[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dataSource, setDataSource] = useState<DataSource | null>(null);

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

      // A API documentada (GET /api/v1/boards/{id}) retorna apenas os metadados
      // do quadro e não expõe endpoints de listagem de task-groups nem de tasks.
      // Caso a resposta inclua columns, normalizamos; caso contrário, inicia vazio
      // sem misturar dados fictícios com dados reais da API.
      const cols = normalizeLoadedColumns(boardData.columns, boardId);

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
            priority: 'medium',
            assignee: null,
            dueDate: null,
            isArchived: false,
            checklist: [],
          };
        } else {
          createdTask = await taskService.createTask(
            {
              title: data.title,
              description: data.description,
              taskGroupId: data.taskGroupId || columnId,
            },
            nextPosition,
          );
        }

        // TODO(API): enviar prioridade, responsável (assigneeId), prazo e checklist
        // quando o endpoint de tarefas aceitar esses campos. Por ora ficam só no estado.
        const localFields = pickLocalFields(data);

        setColumns((prev) =>
          prev.map((col) => {
            if (col.id !== columnId) return col;
            const newTask: Task = {
              ...createdTask,
              ...localFields,
              columnId,
              position: col.tasks.length,
              checklist: localFields.checklist ?? createdTask.checklist ?? [],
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
      try {
        if (dataSourceRef.current !== 'mock') {
          // A API documentada atualiza só título e descrição.
          await taskService.updateTask(id, {
            title: data.title,
            description: data.description,
          });
        }
        // TODO(API): persistir prioridade, responsável, prazo e checklist.
        const changes = {
          title: data.title,
          description: data.description,
          ...pickLocalFields(data),
        };
        setColumns((prev) =>
          prev.map((col) => ({
            ...col,
            tasks: col.tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)),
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

  const patchTaskLocal = useCallback((id: string, data: TaskLocalFields) => {
    // TODO(API): toggle de subtarefa -> PATCH /api/v1/subtasks/{id}/toggle
    const changes = pickLocalFields(data);
    setColumns((prev) =>
      prev.map((col) => ({
        ...col,
        tasks: col.tasks.map((t) => (t.id === id ? { ...t, ...changes } : t)),
      })),
    );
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

  // ---- Movimentação de Tarefas (Sprint 4 — estado local) -----------------

  const reorderTask = useCallback(
    (columnId: string, taskId: string, newPosition: number) => {
      // TODO: persistir na API quando endpoint de reordenação existir
      setColumns((prev) =>
        prev.map((col) => {
          if (col.id !== columnId) return col;
          const idx = col.tasks.findIndex((t) => t.id === taskId);
          if (idx === -1) return col;

          const tasks = [...col.tasks];
          const [moved] = tasks.splice(idx, 1);
          const clamped = clampIndex(newPosition, tasks.length);
          if (idx === clamped) return col;

          tasks.splice(clamped, 0, moved);
          return { ...col, tasks: reindex(tasks) };
        }),
      );
    },
    [],
  );

  const moveTask = useCallback(
    (
      taskId: string,
      fromColumnId: string,
      toColumnId: string,
      newPosition: number,
    ) => {
      if (fromColumnId === toColumnId) {
        reorderTask(fromColumnId, taskId, newPosition);
        return;
      }

      // TODO: persistir na API quando endpoint de movimentação existir
      setColumns((prev) => {
        let movedTask: Task | undefined;

        // 1. Remover da coluna de origem
        const withoutTask = prev.map((col) => {
          if (col.id !== fromColumnId) return col;
          const idx = col.tasks.findIndex((t) => t.id === taskId);
          if (idx === -1) return col;
          movedTask = col.tasks[idx];
          const tasks = [...col.tasks];
          tasks.splice(idx, 1);
          return { ...col, tasks: reindex(tasks) };
        });

        if (!movedTask) return prev;

        const targetExists = withoutTask.some((col) => col.id === toColumnId);
        if (!targetExists) return prev;

        // 2. Inserir na coluna de destino
        const updatedTask: Task = { ...movedTask, columnId: toColumnId };

        return withoutTask.map((col) => {
          if (col.id !== toColumnId) return col;
          const tasks = [...col.tasks];
          const clamped = clampIndex(newPosition, tasks.length);
          tasks.splice(clamped, 0, updatedTask);
          return { ...col, tasks: reindex(tasks) };
        });
      });
    },
    [reorderTask],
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
      patchTaskLocal,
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
      patchTaskLocal,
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
