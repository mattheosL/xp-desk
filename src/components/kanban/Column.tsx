import { useMemo, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useBoard } from '../../hooks/useBoard';
import type { BoardColumn } from '../../types/board';
import type { Task } from '../../types/task';
import { AddCardForm } from './AddCardForm';
import { ColumnFormModal } from './ColumnFormModal';
import { ColumnHeader } from './ColumnHeader';
import { TaskCard } from './TaskCard';
import './Column.css';

interface ColumnProps {
  column: BoardColumn;
  onTaskClick?: (task: Task) => void;
  /** Abre o TaskModal em modo "criar" nesta coluna (Membro 4). */
  onCreateTask?: (columnId: string) => void;
}

function isDoneColumn(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return (
    normalized.includes('conclu') ||
    normalized.includes('finaliz') ||
    normalized === 'done'
  );
}

export function Column({ column, onTaskClick, onCreateTask }: ColumnProps) {
  const { archiveColumn } = useBoard();

  const [isAddingCard, setIsAddingCard] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const orderedTasks = useMemo(
    () =>
      [...column.tasks]
        .filter((task) => !task.isArchived)
        .sort((a, b) => a.position - b.position),
    [column.tasks],
  );

  const { setNodeRef, isOver } = useDroppable({
    id: `column-${column.id}`,
    data: { type: 'column', column },
  });

  const variantClass = isDoneColumn(column.name)
    ? 'xp-column--green'
    : 'xp-column--blue';

  const taskItemIds = useMemo(
    () => orderedTasks.map((task) => `task-${task.id}`),
    [orderedTasks],
  );

  return (
    <section
      ref={setNodeRef}
      className={`xp-column ${variantClass}${isOver ? ' xp-column--drag-over' : ''}`}
      aria-label={`Coluna ${column.name}`}
    >
      <ColumnHeader
        column={column}
        taskCount={orderedTasks.length}
        onOpenEditModal={() => setIsEditModalOpen(true)}
        onOpenAddCard={() =>
          onCreateTask ? onCreateTask(column.id) : setIsAddingCard(true)
        }
        onArchive={() => archiveColumn(column.id)}
      />

      <div className="xp-column__body">
        <SortableContext items={taskItemIds} strategy={verticalListSortingStrategy}>
          {orderedTasks.length === 0 && !isAddingCard ? (
            <p className="xp-column__empty">Nenhuma tarefa nesta coluna.</p>
          ) : (
            <div className="xp-column__cards">
              {orderedTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onClick={() => onTaskClick?.(task)}
                />
              ))}
            </div>
          )}
        </SortableContext>

        {isAddingCard && (
          <AddCardForm
            columnId={column.id}
            onClose={() => setIsAddingCard(false)}
          />
        )}
      </div>

      <ColumnFormModal
        isOpen={isEditModalOpen}
        boardId={column.boardId}
        column={column}
        onClose={() => setIsEditModalOpen(false)}
      />
    </section>
  );
}