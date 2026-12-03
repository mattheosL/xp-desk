import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useBoard } from '../../hooks/useBoard';
import { Column } from './Column';
import { ColumnFormModal } from './ColumnFormModal';
import type { Task } from '../../types/task';
import '../../css/Board.css';

interface BoardProps {
  boardOptions?: { id: string; name: string }[];
  onBoardChange?: (id: string) => void;
  onTaskClick?: (task: Task) => void;
  /** Abre o TaskModal em modo "criar" (Membro 4). Sem coluna = primeira coluna. */
  onCreateTask?: (columnId?: string) => void;
}

export function Board({ onTaskClick, onCreateTask, boardOptions = [], onBoardChange }: BoardProps) {
  const { board, columns, moveTask, loadBoard } = useBoard();
  const [isCreateColumnOpen, setIsCreateColumnOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const targetId = String(over.id);
    if (!activeId.startsWith('task-')) return;

    const taskId = activeId.slice(5);
    const source = columns.find(column => column.tasks.some(task => task.id === taskId));
    if (!source) return;

    const target = columns.find(column =>
      targetId === `column-${column.id}` ||
      column.tasks.some(task => targetId === `task-${task.id}`)
    );
    if (!target) return;

    const targetIndex = target.tasks.findIndex(task => targetId === `task-${task.id}`);
    const position = targetIndex === -1 ? target.tasks.length : targetIndex;

    void moveTask(taskId, source.id, target.id, position).catch(() => {});
  }

  if (!board) return null;

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <section className="kanban-board" aria-label={`Quadro ${board.name}`}>
        <header className="kanban-board-heading">
          <div className="kanban-toolbar">
            <button
              type="button"
              disabled={!onCreateTask || !columns.length}
              onClick={() => onCreateTask?.()}
              title={columns.length ? 'Criar um novo card' : 'Crie uma coluna antes de adicionar cards'}
            >
              <span aria-hidden="true">📑</span> Novo Card
            </button>

            <button
              type="button"
              onClick={() => setIsCreateColumnOpen(true)}
              title="Criar uma nova coluna"
            >
              <span aria-hidden="true">📋</span> Coluna
            </button>

            <button type="button" disabled title="Configurações ainda não implementadas">
              <span aria-hidden="true">⚙️</span> Configurações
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
                { id: board.id, name: board.name }
              ].map(item => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>

            <button type="button" onClick={() => void loadBoard(board.id)} aria-label="Atualizar quadro">↻</button>
          </div>
        </header>
        <div className="kanban-board-columns" tabIndex={0} aria-label="Colunas do quadro">
          {columns.map(column => (
            <div
              className={`kanban-column-slot${/conclu|done|finaliz/i.test(column.name) ? ' kanban-column-done' : ''}`}
              key={column.id}
            >
              <Column column={column} onTaskClick={onTaskClick} onCreateTask={onCreateTask} />
            </div>
          ))}
          {!columns.length && <p className="kanban-board-empty">Nenhuma coluna cadastrada neste quadro.</p>}
        </div>
      </section>

      <ColumnFormModal
        isOpen={isCreateColumnOpen}
        boardId={board.id}
        onClose={() => setIsCreateColumnOpen(false)}
      />
    </DndContext>
  );
}
