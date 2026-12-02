import { TaskCard } from './TaskCard';
import type { BoardColumn } from '../../types/board';
import type { Task } from '../../types/task';

interface ColumnProps {
  column: BoardColumn;
  onTaskClick?: (task: Task) => void;
  /** Abre o TaskModal em modo "criar" nesta coluna (Membro 4). */
  onCreateTask?: (columnId: string) => void;
}

export function Column({ column, onTaskClick, onCreateTask }: ColumnProps) {
  return (
    <section className="window">
      <div className="title-bar">
        <div className="title-bar-text">
          {column.name} ({column.tasks.length})
        </div>

        <button
          className="xp-column-add"
          type="button"
          disabled={!onCreateTask}
          onClick={() => onCreateTask?.(column.id)}
          title={onCreateTask ? 'Adicionar card nesta coluna' : 'Aguardando formulário de cards'}
          aria-label={`Adicionar card em ${column.name}`}
        >
          +
        </button>
      </div>
      <div className="window-body feature-grid">
        {column.tasks.map(task => (
          <TaskCard key={task.id} task={task} onClick={() => onTaskClick?.(task)} />
        ))}
      </div>
    </section>
  );
}
