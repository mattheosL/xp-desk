import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task, TaskPriority } from '../../types/task';
import { checklistProgress } from './Checklist';
import { MemberAvatar } from './AssigneeSelect';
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

export const PRIORITY_ICONS: Record<TaskPriority, string> = {
  high: '▲',
  medium: '●',
  low: '▼',
};

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DueDateInfo {
  /** Data no formato dd/mm/aaaa. */
  label: string;
  /** Texto relativo a hoje: "Hoje", "Amanhã", "Em 3 dias", "Vencido há 2 dias". */
  relative: string;
  /** Dias até o prazo (negativo = vencido). */
  days: number;
  overdue: boolean;
  today: boolean;
  /** Vence nos próximos 3 dias (inclui hoje). */
  soon: boolean;
}

export function dueDateInfo(dueDate: string | null | undefined): DueDateInfo | null {
  const date = dueDate ? new Date(dueDate) : null;
  if (!date || Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const days = Math.round((day.getTime() - today.getTime()) / DAY_MS);

  let relative = '';
  if (days === 0) relative = 'Hoje';
  else if (days === 1) relative = 'Amanhã';
  else if (days > 1 && days <= 7) relative = `Em ${days} dias`;
  else if (days === -1) relative = 'Vencido ontem';
  else if (days < -1) relative = `Vencido há ${-days} dias`;

  return {
    label: date.toLocaleDateString('pt-BR'),
    relative,
    days,
    overdue: days < 0,
    today: days === 0,
    soon: days >= 0 && days <= 3,
  };
}

function cardInfo(task: Task) {
  const due = dueDateInfo(task.dueDate);
  const checklist = checklistProgress(task.checklist);
  return {
    due,
    checklist,
    checklistDone: checklist.total > 0 && checklist.done === checklist.total,
    dueClass: due?.overdue ? ' is-overdue' : due?.today ? ' is-today' : due?.soon ? ' is-soon' : '',
    dueText: due ? (due.relative && (due.overdue || due.soon) ? due.relative : due.label) : 'Sem prazo',
  };
}

/** Conteúdo visual do card (usado no card real e na cópia que segue o ponteiro). */
function TaskCardContent({ task }: { task: Task }) {
  const { due, checklist, checklistDone, dueClass, dueText } = cardInfo(task);

  return (
    <>
      <h3>{task.title}</h3>

      <span className="xp-task-tags">
        <span
          className={`xp-priority xp-priority-${task.priority}`}
          title={`Prioridade ${PRIORITY_LABELS[task.priority]}`}
        >
          <span className="xp-priority-icon" aria-hidden="true">{PRIORITY_ICONS[task.priority]}</span>{' '}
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
          className={`xp-task-due${dueClass}`}
          title={due ? `Prazo: ${due.label}${due.relative ? ` (${due.relative})` : ''}` : 'Sem prazo definido'}
        >
          <span aria-hidden="true">🗓️</span> {dueText}
        </span>

        {task.assignee ? (
          <span className="xp-task-avatar" title={`Responsável: ${task.assignee}`}>
            <MemberAvatar name={task.assignee} size={22} />
            <span className="xp-task-assignee">{task.assignee}</span>
          </span>
        ) : (
          <span className="xp-task-unassigned">Sem responsável</span>
        )}
      </span>
    </>
  );
}

/** Cópia do card exibida no DragOverlay enquanto ele é arrastado. */
export function TaskCardOverlay({ task }: { task: Task }) {
  return (
    <div className={`feature-card xp-task-card xp-task-card--${task.priority} is-overlay`} aria-hidden="true">
      <TaskCardContent task={task} />
    </div>
  );
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `task-${task.id}`,
    data: { type: 'task', task },
    // Anima os cards abrindo espaço de forma mais suave.
    transition: { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  });

  // Ao soltar um card arrastado o navegador dispara um "click": ignoramos esse clique.
  const draggedRef = useRef(false);
  useEffect(() => {
    if (isDragging) {
      draggedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      draggedRef.current = false;
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isDragging]);

  const { due, checklist } = cardInfo(task);

  const cardLabel = [
    task.title,
    `Prioridade ${PRIORITY_LABELS[task.priority]}`,
    due ? `Prazo ${due.label}${due.relative ? `, ${due.relative}` : ''}` : 'Sem prazo',
    task.assignee ? `Responsável ${task.assignee}` : 'Sem responsável',
    checklist.total ? `Checklist ${checklist.done} de ${checklist.total}` : '',
    'Enter abre, Espaço arrasta.',
  ]
    .filter(Boolean)
    .join('. ');

  function handleClick() {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    onClick(task.id);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    // Enter abre o card (click nativo do botão); as demais teclas vão para o dnd-kit.
    if (event.key === 'Enter') return;
    listeners?.onKeyDown?.(event);
  }

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      className={`feature-card xp-task-card xp-task-card--${task.priority}${isDragging ? ' is-dragging' : ''}`}
      {...attributes}
      {...listeners}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      aria-roledescription="card arrastável"
      aria-label={cardLabel}
    >
      <TaskCardContent task={task} />
    </button>
  );
}
