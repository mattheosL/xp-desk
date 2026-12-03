import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBoard } from '../../hooks/useBoard';
import type { AssigneeOption, SubTask, Task, TaskPriority } from '../../types/task';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Input';
import { Checklist, checklistProgress } from './Checklist';
import { PRIORITY_LABELS, UserAvatar, dueDateInfo } from './TaskCard';
import '../../css/TaskModal.css';

// ---------------------------------------------------------------------------
// Estado de abertura do modal (controlado por quem renderiza o quadro)
// ---------------------------------------------------------------------------

export type TaskModalState =
  | { mode: 'view'; taskId: string }
  | { mode: 'edit'; taskId: string }
  | { mode: 'create'; columnId?: string }
  | null;

interface TaskModalProps {
  state: TaskModalState;
  onClose: () => void;
  /** Membros do projeto que podem ser responsáveis (UUID + username). */
  assigneeOptions?: AssigneeOption[];
}

// ---------------------------------------------------------------------------
// Formulário e validação
// ---------------------------------------------------------------------------

export const TITLE_MIN = 3;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 1000;

const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

interface TaskFormValues {
  title: string;
  description: string;
  priority: TaskPriority;
  assigneeId: string;
  dueDate: string; // yyyy-mm-dd ('' = sem prazo)
  columnId: string;
  withChecklist: boolean;
  checklist: SubTask[];
}

type TaskFormErrors = Partial<Record<keyof TaskFormValues, string>>;

function toDateInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayInput(): string {
  return toDateInput(new Date().toISOString());
}

/** Regras de validação do card (exportada para testes/reuso). */
export function validateTaskForm(
  values: TaskFormValues,
  options: { columnIds: string[]; assigneeIds: string[]; originalDueDate?: string },
): TaskFormErrors {
  const errors: TaskFormErrors = {};
  const title = values.title.trim();

  if (!title) errors.title = 'O título é obrigatório.';
  else if (title.length < TITLE_MIN) errors.title = `Use pelo menos ${TITLE_MIN} caracteres.`;
  else if (title.length > TITLE_MAX) errors.title = `Use no máximo ${TITLE_MAX} caracteres.`;

  if (values.description.trim().length > DESCRIPTION_MAX) {
    errors.description = `A descrição pode ter no máximo ${DESCRIPTION_MAX} caracteres.`;
  }

  if (!PRIORITIES.includes(values.priority)) errors.priority = 'Escolha uma prioridade.';

  if (values.assigneeId && !options.assigneeIds.includes(values.assigneeId)) {
    errors.assigneeId = 'Escolha um responsável da lista.';
  }

  if (values.dueDate) {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(values.dueDate) &&
      !Number.isNaN(new Date(`${values.dueDate}T00:00:00`).getTime());
    if (!valid) {
      errors.dueDate = 'Informe uma data válida.';
    } else if (values.dueDate < todayInput() && values.dueDate !== options.originalDueDate) {
      // Um prazo já vencido pode ser mantido na edição, mas não escolhido de novo.
      errors.dueDate = 'O prazo não pode ser uma data passada.';
    }
  }

  if (!options.columnIds.includes(values.columnId)) errors.columnId = 'Escolha uma coluna.';

  if (values.withChecklist && values.checklist.length === 0) {
    errors.checklist = 'Adicione pelo menos um item ou desmarque "Adicionar checklist".';
  }

  return errors;
}

function initialValues(
  task: Task | undefined,
  columnId: string,
  assignees: AssigneeOption[] = [],
): TaskFormValues {
  const checklist = task?.checklist ?? [];
  const matchedByName =
    !task?.assigneeId && task?.assignee
      ? assignees.find((m) => m.username === task.assignee)?.id ?? task.assignee
      : '';

  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'medium',
    assigneeId: task?.assigneeId ?? matchedByName,
    dueDate: toDateInput(task?.dueDate ?? null),
    columnId: task?.columnId ?? columnId,
    withChecklist: checklist.length > 0,
    checklist,
  };
}

function sameChecklist(a: SubTask[], b: SubTask[]) {
  return a.length === b.length &&
    a.every((item, i) => item.id === b[i].id && item.completed === b[i].completed && item.title === b[i].title);
}

// ---------------------------------------------------------------------------
// Componente
// ---------------------------------------------------------------------------

export function TaskModal({ state, onClose, assigneeOptions = [] }: TaskModalProps) {
  const { columns, addTask, updateTask, saveTaskChecklist, moveTask, archiveTask } = useBoard();

  const [mode, setMode] = useState<'view' | 'edit' | 'create'>('view');
  const [values, setValues] = useState<TaskFormValues>(() => initialValues(undefined, ''));
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Rascunho da tela de detalhes (só aplica em "Salvar Alterações").
  const [tab, setTab] = useState<'info' | 'checklist'>('info');
  const [draftChecklist, setDraftChecklist] = useState<SubTask[]>([]);
  const [moveTo, setMoveTo] = useState('');
  const moveSelectRef = useRef<HTMLSelectElement>(null);

  const taskId = state && 'taskId' in state ? state.taskId : null;
  const task = useMemo(
    () => (taskId ? columns.flatMap((c) => c.tasks).find((t) => t.id === taskId) : undefined),
    [columns, taskId],
  );

  const assignees = useMemo(() => {
    const byId = new Map<string, AssigneeOption>();
    for (const member of assigneeOptions) {
      if (member.id && member.username) {
        byId.set(member.id, member);
      }
    }
    for (const col of columns) {
      for (const item of col.tasks) {
        if (item.assigneeId && item.assignee && !byId.has(item.assigneeId)) {
          byId.set(item.assigneeId, { id: item.assigneeId, username: item.assignee });
        } else if (
          !item.assigneeId &&
          item.assignee &&
          !Array.from(byId.values()).some((m) => m.username === item.assignee)
        ) {
          byId.set(item.assignee, { id: item.assignee, username: item.assignee });
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      a.username.localeCompare(b.username, 'pt-BR'),
    );
  }, [assigneeOptions, columns]);

  function resetDetails(current: Task | undefined) {
    setTab('info');
    setDraftChecklist(current?.checklist ?? []);
    setMoveTo('');
    setSaveError('');
  }

  // Reinicia o formulário sempre que o modal abre com outro card / modo.
  const stateKey = state ? `${state.mode}:${taskId ?? ('columnId' in state ? state.columnId : '')}` : '';
  useEffect(() => {
    if (!state) return;
    const defaultColumn = 'columnId' in state && state.columnId ? state.columnId : columns[0]?.id ?? '';
    setMode(state.mode);
    setValues(initialValues(task, defaultColumn, assignees));
    setErrors({});
    setSubmitted(false);
    resetDetails(task);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey]);

  // O card foi removido/arquivado enquanto o modal estava aberto.
  useEffect(() => {
    if (state && state.mode !== 'create' && !task) onClose();
  }, [state, task, onClose]);

  if (!state) return null;

  const validationOptions = {
    columnIds: columns.map((c) => c.id),
    assigneeIds: assignees.map((m) => m.id),
    originalDueDate: mode === 'edit' ? toDateInput(task?.dueDate ?? null) : undefined,
  };

  function setField<K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) {
    const next = { ...values, [field]: value };
    setValues(next);
    // Depois da primeira tentativa de salvar, revalida enquanto o usuário digita.
    if (submitted) setErrors(validateTaskForm(next, validationOptions));
  }

  function startEdit() {
    if (!task) return;
    setValues(initialValues(task, task.columnId, assignees));
    setErrors({});
    setSubmitted(false);
    setSaveError('');
    setMode('edit');
  }

  function backToDetails() {
    resetDetails(task);
    setMode('view');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setSaveError('');

    const found = validateTaskForm(values, validationOptions);
    setErrors(found);
    if (Object.keys(found).length) {
      window.setTimeout(() => {
        document.querySelector<HTMLElement>('.xp-task-form [aria-invalid="true"]')?.focus();
      });
      return;
    }

    const selectedAssignee = assignees.find((m) => m.id === values.assigneeId);
    const isRealMemberId = selectedAssignee
      ? assigneeOptions.some((m) => m.id === selectedAssignee.id) ||
        selectedAssignee.id !== selectedAssignee.username
      : false;

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
      assigneeId: selectedAssignee && isRealMemberId ? selectedAssignee.id : null,
      assignee: selectedAssignee?.username ?? null,
      dueDate: values.dueDate ? `${values.dueDate}T23:59:00` : null,
      checklist: values.withChecklist ? values.checklist : [],
    };

    setSaving(true);
    try {
      if (mode === 'create') {
        await addTask(values.columnId, { ...payload, taskGroupId: values.columnId });
        onClose();
      } else if (task) {
        await updateTask(task.id, payload);
        resetDetails({ ...task, ...payload });
        setMode('view');
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar o card.');
    } finally {
      setSaving(false);
    }
  }

  // ---- Detalhes do Card (imagens 4 e 5) -----------------------------------

  if (mode === 'view' && task) {
    const due = dueDateInfo(task.dueDate);
    const currentColumn = columns.find((c) => c.id === task.columnId);
    const otherColumns = columns.filter((c) => c.id !== task.columnId);
    const progress = checklistProgress(draftChecklist);
    const checklistChanged = !sameChecklist(draftChecklist, task.checklist ?? []);
    const dirty = checklistChanged || Boolean(moveTo);

    async function saveDetails() {
      if (!task) return;
      setSaving(true);
      setSaveError('');
      try {
        if (checklistChanged) {
          await saveTaskChecklist(task.id, draftChecklist);
        }
        if (moveTo) {
          const target = columns.find((c) => c.id === moveTo);
          await moveTask(task.id, task.columnId, moveTo, target?.tasks.length ?? 0);
        }
        setMoveTo('');
      } catch (err) {
        setSaveError(
          err instanceof Error ? err.message : 'Não foi possível salvar as alterações.',
        );
      } finally {
        setSaving(false);
      }
    }

    async function handleArchive() {
      if (!task) return;
      if (!window.confirm(`Arquivar o card "${task.title}"?`)) return;
      setSaving(true);
      setSaveError('');
      try {
        await archiveTask(task.id);
        onClose();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : 'Não foi possível arquivar o card.');
        setSaving(false);
      }
    }

    function focusMove() {
      setTab('info');
      window.setTimeout(() => moveSelectRef.current?.focus());
    }

    return (
      <Modal
        isOpen
        title="Detalhes do Card"
        onClose={onClose}
        size="xl"
        busy={saving}
        footer={
          <>
            <Button icon={<span className="xp-icon-ok">✔</span>} onClick={saveDetails} disabled={!dirty || saving}>
              Salvar Alterações
            </Button>
            <Button icon="📦" onClick={handleArchive} disabled={saving}>
              Arquivar Card
            </Button>
            <Button icon={<span className="xp-icon-cancel">✖</span>} onClick={onClose} disabled={saving}>
              Fechar
            </Button>
          </>
        }
      >
        <div className="xp-task-view">
          <aside className="xp-task-actions" aria-label="Ações">
            <h3>Ações</h3>
            <Button icon="✏️" onClick={startEdit} block>
              Editar Tarefa
            </Button>
            <Button icon="🔁" onClick={focusMove} disabled={!otherColumns.length} block>
              Mover para outra coluna
            </Button>
            <Button icon="📦" onClick={handleArchive} disabled={saving} block>
              Arquivar Tarefa
            </Button>
            <Button
              icon={<span className="xp-icon-cancel">✖</span>}
              disabled
              block
              title="A API não possui endpoint para excluir tarefas (apenas arquivar)."
            >
              Excluir Tarefa
            </Button>
          </aside>

          <div className="xp-task-main">
            <header className="xp-task-heading">
              <span
                className={`xp-priority-square xp-priority-${task.priority}`}
                title={`Prioridade ${PRIORITY_LABELS[task.priority]}`}
                aria-hidden="true"
              />
              <h2>{task.title}</h2>
            </header>

            {saveError && <p className="form-alert" role="alert">{saveError}</p>}

            <menu role="tablist" aria-label="Seções do card">
              <button
                type="button"
                role="tab"
                id="xp-task-tab-info"
                aria-controls="xp-task-panel"
                aria-selected={tab === 'info'}
                onClick={() => setTab('info')}
              >
                Informações
              </button>
              <button
                type="button"
                role="tab"
                id="xp-task-tab-checklist"
                aria-controls="xp-task-panel"
                aria-selected={tab === 'checklist'}
                onClick={() => setTab('checklist')}
              >
                Checklist ({progress.done}/{progress.total})
              </button>
            </menu>

            <div
              role="tabpanel"
              id="xp-task-panel"
              aria-labelledby={tab === 'info' ? 'xp-task-tab-info' : 'xp-task-tab-checklist'}
              className="xp-task-panel"
            >
              {tab === 'info' ? (
                <div className="xp-task-info">
                  <div className="xp-task-info-main">
                    <h4>Descrição:</h4>
                    <div className="xp-task-description-box">
                      {task.description || <span className="xp-muted">Sem descrição.</span>}
                    </div>

                    <dl className="xp-task-props">
                      <dt>Prioridade:</dt>
                      <dd>
                        <span className={`xp-priority xp-priority-${task.priority}`}>
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </dd>

                      <dt>Responsável:</dt>
                      <dd className="xp-task-prop-icon">
                        {task.assignee ? (
                          <>
                            <UserAvatar size={18} /> {task.assignee}
                          </>
                        ) : (
                          <span className="xp-muted">Sem responsável</span>
                        )}
                      </dd>

                      <dt>Prazo:</dt>
                      <dd className={`xp-task-prop-icon${due?.overdue ? ' is-overdue' : ''}`}>
                        <span aria-hidden="true">🗓️</span>
                        {due ? `${due.label}${due.overdue ? ' (vencido)' : due.today ? ' (hoje)' : ''}` : 'Sem prazo'}
                      </dd>
                    </dl>
                  </div>

                  <div className="xp-task-info-side">
                    <Select label="Status" value={task.columnId} disabled>
                      <option value={task.columnId}>{currentColumn?.name ?? '—'}</option>
                    </Select>

                    <div className="form-field xp-field">
                      <label htmlFor="xp-task-move">Movimentar para:</label>
                      <select
                        id="xp-task-move"
                        ref={moveSelectRef}
                        value={moveTo}
                        disabled={!otherColumns.length}
                        onChange={(e) => setMoveTo(e.target.value)}
                      >
                        <option value="">Manter em {currentColumn?.name ?? 'coluna atual'}</option>
                        {otherColumns.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      {moveTo && (
                        <span className="field-hint">Clique em "Salvar Alterações" para mover.</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <Checklist items={draftChecklist} readOnly onChange={setDraftChecklist} />
              )}
            </div>
          </div>
        </div>
      </Modal>
    );
  }

  // ---- Criar / Editar Card (imagem 2) -------------------------------------

  const isCreate = mode === 'create';
  const formId = 'xp-task-form';
  const cancel = () => (isCreate || !task ? onClose() : backToDetails());

  return (
    <Modal
      isOpen
      busy={saving}
      size="lg"
      title={isCreate ? 'Criar Novo Card' : 'Editar Card'}
      onClose={cancel}
      footer={
        <>
          <Button
            type="submit"
            form={formId}
            loading={saving}
            icon={<span className="xp-icon-ok">✔</span>}
          >
            {isCreate ? 'Criar Card' : 'Salvar Card'}
          </Button>
          <Button onClick={cancel} disabled={saving} icon={<span className="xp-icon-cancel">✖</span>}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id={formId} className="xp-task-form" onSubmit={handleSubmit} noValidate>
        {saveError && <p className="form-alert" role="alert">{saveError}</p>}

        <Input
          label="Título:"
          required
          data-autofocus
          value={values.title}
          maxLength={TITLE_MAX + 20}
          error={errors.title}
          onChange={(e) => setField('title', e.target.value)}
        />

        <TextArea
          label="Descrição:"
          value={values.description}
          rows={2}
          error={errors.description}
          onChange={(e) => setField('description', e.target.value)}
        />

        <div className="xp-task-form-row">
          <Select
            label="Prioridade:"
            value={values.priority}
            error={errors.priority}
            onChange={(e) => setField('priority', e.target.value as TaskPriority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
            ))}
          </Select>

          <Select
            label="Responsável:"
            value={values.assigneeId}
            error={errors.assigneeId}
            startIcon={<UserAvatar size={18} />}
            onChange={(e) => setField('assigneeId', e.target.value)}
          >
            <option value="">Sem responsável</option>
            {assignees.map((member) => (
              <option key={member.id} value={member.id}>{member.username}</option>
            ))}
          </Select>

          <Input
            label="Prazo:"
            type="date"
            value={values.dueDate}
            min={isCreate ? todayInput() : undefined}
            error={errors.dueDate}
            onChange={(e) => setField('dueDate', e.target.value)}
          />
        </div>

        {isCreate && columns.length > 1 && (
          <Select
            label="Coluna:"
            required
            value={values.columnId}
            error={errors.columnId}
            onChange={(e) => setField('columnId', e.target.value)}
          >
            {columns.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        )}

        <div className="xp-task-checklist-toggle">
          <input
            type="checkbox"
            id="xp-task-with-checklist"
            checked={values.withChecklist}
            onChange={(e) => setField('withChecklist', e.target.checked)}
          />
          <label htmlFor="xp-task-with-checklist">Adicionar checklist</label>
        </div>

        {values.withChecklist && (
          <>
            <Checklist
              items={values.checklist}
              disabled={saving}
              onChange={(checklist) => setField('checklist', checklist)}
            />
            {errors.checklist && (
              <span className="xp-field-error" role="alert">{errors.checklist}</span>
            )}
          </>
        )}
      </form>
    </Modal>
  );
}
