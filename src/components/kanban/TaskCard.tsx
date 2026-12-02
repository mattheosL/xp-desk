import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task, TaskPriority } from '../../types/task';
import { checklistProgress } from './Checklist';
import '../../css/TaskModal.css';

interface TaskCardProps {
  task: Task;
  onClick: (id: string) => void;
}

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

/** Data de prazo formatada e se já venceu (compara só o dia). */
export function dueDateInfo(dueDate: string | null) {
  const date = dueDate ? new Date(dueDate) : null;
  if (!date || Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);

  return {
    label: date.toLocaleDateString('pt-BR'),
    overdue: day < today,
    today: day.getTime() === today.getTime(),
  };
}

/** Avatar de usuário no estilo XP (usado no card e no modal). */
export function UserAvatar({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 36" width={size} height={Math.round(size * 1.13)} aria-hidden="true">
      <ellipse cx="16" cy="25" rx="12" ry="9" fill="#0758bc" stroke="#17365d" />
      <ellipse cx="13" cy="23" rx="6" ry="5" fill="#4eb6ff" />
      <ellipse cx="16" cy="12" rx="8" ry="10" fill="#192b43" />
      <ellipse cx="16" cy="14" rx="6" ry="7" fill="#eab17a" />
      <path d="M10 12 Q11 3 20 7 L23 12 Q16 7 10 12" fill="#302b29" />
    </svg>
  );
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  // ID no formato combinado com o Board: "task-{id}"
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { type: 'task', task },
  });

  // Evita abrir o modal no "click" que o navegador dispara ao soltar o card.
  const draggedRef = useRef(false);
  useEffect(() => {
    if (isDragging) {
      draggedRef.current = true;
      return;
    }
    // Solta a trava depois do click pós-drop (ou se o drop foi fora do card).
    const timer = window.setTimeout(() => {
      draggedRef.current = false;
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isDragging]);

  const due = dueDateInfo(task.dueDate);
  const checklist = checklistProgress(task.checklist);
  const checklistDone = checklist.total > 0 && checklist.done === checklist.total;

  function handleClick() {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    onClick(task.id);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    // Enter abre o card; Espaço (e setas) ficam para o arraste por teclado do dnd-kit.
    if (event.key === 'Enter') return;
    listeners?.onKeyDown?.(event);
  }

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      className={`feature-card xp-task-card${isDragging ? ' is-dragging' : ''}`}
      {...attributes}
      {...listeners}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      aria-roledescription="card arrastável"
      aria-label={`${task.title}. Prioridade ${PRIORITY_LABELS[task.priority]}. Enter abre, Espaço arrasta.`}
    >
      <h3>{task.title}</h3>

      <span className="xp-task-tags">
        <span className={`xp-priority xp-priority-${task.priority}`}>
          {PRIORITY_LABELS[task.priority]}
        </span>

        {checklist.total > 0 && (
          <span
            className={`xp-task-checklist${checklistDone ? ' is-complete' : ''}`}
            title={`Checklist: ${checklist.done} de ${checklist.total} concluídos`}
          >
            <span aria-hidden="true">☑</span> {checklist.done}/{checklist.total}
          </span>
        )}
      </span>

      <span className="xp-task-footer">
        <span
          className={`xp-task-due${due?.overdue ? ' is-overdue' : ''}${due?.today ? ' is-today' : ''}`}
          title={due?.overdue ? 'Prazo vencido' : due?.today ? 'Vence hoje' : 'Prazo'}
        >
          <span aria-hidden="true">🗓️</span> {due ? due.label : 'Sem prazo'}
          {due?.overdue && <span className="xp-sr-only"> (vencido)</span>}
        </span>

        {task.assignee && (
          <span className="xp-task-avatar" title={`Responsável: ${task.assignee}`}>
            <UserAvatar size={30} />
            <span className="xp-sr-only">Responsável: {task.assignee}</span>
          </span>
        )}
      </span>
    </button>
  );
}
