import { useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  closestCorners,
  defaultDropAnimationSideEffects,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
  type ScreenReaderInstructions,
} from '@dnd-kit/core';

import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useBoard } from '../../hooks/useBoard';
import { Column } from './Column';
import { ColumnFormModal } from './ColumnFormModal';
import { BoardAppearanceModal } from './BoardAppearanceModal.tsx';
import { TaskCardOverlay } from './TaskCard';

import type { BoardColumn } from '../../types/board';
import type { Task } from '../../types/task';

import '../../css/Board.css';

interface BoardProps {
  boardOptions?: { id: string; name: string }[];
  onBoardChange?: (id: string) => void;
  onTaskClick?: (task: Task) => void;
  onCreateTask?: (columnId?: string) => void;
  appearance?: { name: string; colorHex: string };
  onUpdateAppearance?: (data: {
    name: string;
    colorHex: string;
  }) => Promise<void>;
}

/** Animação do card flutuante "pousando" na posição final. */
const dropAnimation: DropAnimation = {
  duration: 220,
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: '0.35' } },
  }),
};

/** Mantém `position` igual ao índice (o Column ordena os cards por position). */
function reindex(tasks: Task[], columnId: string): Task[] {
  return tasks.map((task, index) =>
    task.position === index && task.columnId === columnId
      ? task
      : { ...task, position: index, columnId },
  );
}

function sortedTasks(column: BoardColumn): Task[] {
  return [...column.tasks]
    .filter(task => !task.isArchived)
    .sort((a, b) => a.position - b.position);
}

/** Coluna que contém o id do dnd-kit ("column-{id}" ou "task-{id}"). */
function findColumn(list: BoardColumn[], dndId: string): BoardColumn | undefined {
  if (dndId.startsWith('column-')) {
    return list.find(column => `column-${column.id}` === dndId);
  }
  return list.find(column => column.tasks.some(task => `task-${task.id}` === dndId));
}

export function Board({
  onTaskClick,
  onCreateTask,
  boardOptions = [],
  onBoardChange,
  appearance,
  onUpdateAppearance,
}: BoardProps) {
  const { board, columns, moveTask, loadBoard } = useBoard();

  const [isCreateColumnOpen, setIsCreateColumnOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);

  /**
   * Prévia local durante o arraste: o card muda de coluna em tempo real,
   * sem chamar a API. Só no "soltar" chamamos moveTask uma única vez.
   */
  const [preview, setPreview] = useState<BoardColumn[] | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const originColumnId = useRef<string | null>(null);

  const visibleColumns = preview ?? columns;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Nomes legíveis para os anúncios do leitor de tela (ids do dnd-kit: "task-{id}" / "column-{id}").
  const describe = useMemo(() => {
    const names = new Map<string, string>();
    for (const column of columns) {
      names.set(`column-${column.id}`, `a coluna ${column.name}`);
      for (const task of column.tasks) names.set(`task-${task.id}`, `o card "${task.title}"`);
    }
    return (id: string | number | undefined) => names.get(String(id ?? '')) ?? 'o card';
  }, [columns]);

  function columnNameOf(dndId: string | number | undefined) {
    const column = findColumn(visibleColumns, String(dndId ?? ''));
    return column ? ` na coluna ${column.name}` : '';
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Você pegou ${describe(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${describe(active.id)} está sobre ${describe(over.id)}${columnNameOf(over.id)}.`
        : `${describe(active.id)} não está sobre uma área válida.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${describe(active.id)} foi solto${columnNameOf(over.id)}.`
        : `${describe(active.id)} foi solto.`,
    onDragCancel: ({ active }) => `Movimentação cancelada. ${describe(active.id)} voltou ao lugar.`,
  };

  const screenReaderInstructions: ScreenReaderInstructions = {
    draggable:
      'Para mover um card, pressione Espaço para pegá-lo, use as setas para escolher a posição ' +
      'e pressione Espaço novamente para soltar. Esc cancela. Enter abre os detalhes.',
  };

  function resetDrag() {
    setPreview(null);
    setActiveTask(null);
    originColumnId.current = null;
  }

  function handleDragStart({ active }: DragStartEvent) {
    const activeId = String(active.id);
    if (!activeId.startsWith('task-')) return;

    const origin = findColumn(columns, activeId);
    const task = origin?.tasks.find(item => `task-${item.id}` === activeId);
    if (!origin || !task) return;

    originColumnId.current = origin.id;
    setActiveTask(task);
    setPreview(columns.map(column => ({ ...column, tasks: sortedTasks(column) })));
  }

  /** Ao passar sobre outra coluna, move o card na prévia para os outros abrirem espaço. */
  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over || !preview) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const from = findColumn(preview, activeId);
    const to = findColumn(preview, overId);
    if (!from || !to || from.id === to.id) return; // reordenar na mesma coluna: o SortableContext anima

    const moving = from.tasks.find(task => `task-${task.id}` === activeId);
    if (!moving) return;

    const overIndex = to.tasks.findIndex(task => `task-${task.id}` === overId);
    let newIndex = to.tasks.length;
    if (overIndex >= 0) {
      const translated = active.rect.current.translated;
      const isBelow = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
      newIndex = overIndex + (isBelow ? 1 : 0);
    }

    setPreview(current =>
      (current ?? preview).map(column => {
        if (column.id === from.id) {
          return { ...column, tasks: reindex(column.tasks.filter(task => task.id !== moving.id), column.id) };
        }
        if (column.id === to.id) {
          const tasks = [...column.tasks];
          tasks.splice(newIndex, 0, moving);
          return { ...column, tasks: reindex(tasks, column.id) };
        }
        return column;
      }),
    );
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    const activeId = String(active.id);
    const fromColumnId = originColumnId.current;

    if (!over || !preview || !fromColumnId || !activeId.startsWith('task-')) {
      resetDrag();
      return;
    }

    const target = findColumn(preview, activeId);
    if (!target) {
      resetDrag();
      return;
    }

    // Reordenação final dentro da coluna em que o card está na prévia.
    let tasks = target.tasks;
    const fromIndex = tasks.findIndex(task => `task-${task.id}` === activeId);
    const overIndex = tasks.findIndex(task => `task-${task.id}` === String(over.id));
    if (overIndex >= 0 && overIndex !== fromIndex) {
      tasks = arrayMove(tasks, fromIndex, overIndex);
    }
    const finalIndex = tasks.findIndex(task => `task-${task.id}` === activeId);

    // moveTask atualiza o estado do contexto de forma otimista e síncrona,
    // então limpar a prévia logo em seguida não causa "pulo" visual.
    void moveTask(activeId.slice(5), fromColumnId, target.id, finalIndex).catch(() => {});
    resetDrag();
  }

  if (!board) return null;

  const boardName = appearance?.name || board.name;
  const boardColor = appearance?.colorHex || board.colorHex || '#dbe7f7';

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={resetDrag}
      accessibility={{ announcements, screenReaderInstructions }}
    >

      <section className="kanban-board" aria-label={`Quadro ${boardName}`}>

        <header className="kanban-board-heading">

          <div className="kanban-toolbar">

            <button
              type="button"
              disabled={!onCreateTask || !columns.length}
              onClick={() => onCreateTask?.()}
              title={columns.length
                ? 'Criar um novo card'
                : 'Crie uma coluna antes de adicionar cards'}
            >
              <span aria-hidden="true">📑</span> Novo Card
            </button>

            <button
              type="button"
              onClick={() => setIsCreateColumnOpen(true)}
            >
              <span aria-hidden="true">📋</span> Coluna
            </button>

            <button
              type="button"
              disabled={!onUpdateAppearance}
              onClick={() => setIsAppearanceOpen(true)}
            >
              <span aria-hidden="true">🎨</span> Personalizar quadro
            </button>

          </div>

          <div className="kanban-toolbar">

            <select
              aria-label="Selecionar quadro"
              value={board.id}
              onChange={event => onBoardChange?.(event.target.value)}
            >
              {[
                ...boardOptions.filter(item => item.id !== board.id),
                { id: board.id, name: boardName },
              ].map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadBoard(board.id)}
              aria-label="Atualizar quadro"
            >
              ↻
            </button>

          </div>

        </header>

        <div
          className="kanban-board-columns"
          style={{ backgroundColor: boardColor }}
          tabIndex={0}
          aria-label="Colunas do quadro"
        >
          {visibleColumns.map(column => (
            <div
              className={`kanban-column-slot${/conclu|done|finaliz/i.test(column.name) ? ' kanban-column-done' : ''}`}
              key={column.id}
            >
              <Column
                column={column}
                onTaskClick={onTaskClick}
                onCreateTask={onCreateTask}
              />
            </div>
          ))}

          {!columns.length && (
            <p className="kanban-board-empty">
              Nenhuma coluna cadastrada neste quadro.
            </p>
          )}
        </div>

        {/* Cópia do card que acompanha o ponteiro (fica dentro de .kanban-board para herdar os estilos). */}
        <DragOverlay dropAnimation={dropAnimation}>
          {activeTask ? <TaskCardOverlay task={activeTask} /> : null}
        </DragOverlay>

      </section>

      <ColumnFormModal
        isOpen={isCreateColumnOpen}
        boardId={board.id}
        onClose={() => setIsCreateColumnOpen(false)}
      />

      {onUpdateAppearance && (
        <BoardAppearanceModal
          isOpen={isAppearanceOpen}
          mode="edit"
          initialName={boardName}
          initialColor={boardColor}
          onClose={() => setIsAppearanceOpen(false)}
          onSave={onUpdateAppearance}
        />
      )}

    </DndContext>
  );
}
  