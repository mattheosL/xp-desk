import type { Task } from '../../types/task';

interface TaskCardProps {
  task: Task;
  onClick?: (task: Task) => void;
}

const priorityLabels = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa'
};

export function TaskCard({ task, onClick }: TaskCardProps) {
  const date = task.dueDate ? new Date(task.dueDate) : null;

  const due = date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('pt-BR')
    : 'Sem prazo';

  return (
    <button
      type="button"
      className="feature-card xp-task-card"
      onClick={() => onClick?.(task)}
    >
      <h3>{task.title}</h3>

      <span className={`xp-priority xp-priority-${task.priority}`}>
        {priorityLabels[task.priority]}
      </span>

      <span className="xp-task-footer">
        <span>
          <span aria-hidden="true">🗓️</span> {due}
        </span>

        {task.assignee && (
          <span
            className="xp-task-avatar"
            title={task.assignee}
            aria-label={`Responsável: ${task.assignee}`}
          >
            <svg viewBox="0 0 32 36" width="30" height="34" aria-hidden="true">
              <ellipse cx="16" cy="25" rx="12" ry="9" fill="#0758bc" stroke="#17365d" />
              <ellipse cx="13" cy="23" rx="6" ry="5" fill="#4eb6ff" />
              <ellipse cx="16" cy="12" rx="8" ry="10" fill="#192b43" />
              <ellipse cx="16" cy="14" rx="6" ry="7" fill="#eab17a" />
              <path d="M10 12 Q11 3 20 7 L23 12 Q16 7 10 12" fill="#302b29" />
            </svg>
          </span>
        )}
      </span>
    </button>
  );
}