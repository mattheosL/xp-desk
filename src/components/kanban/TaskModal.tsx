import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBoard } from '../../hooks/useBoard';
import { getFieldErrors, isApiError } from '../../services/api';
import type { AssigneeOption, SubTask, Task, TaskPriority, UpdateTaskInput } from '../../types/task';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Input';
import { Checklist, checklistProgress } from './Checklist';
import { PRIORITY_ICONS, PRIORITY_LABELS, dueDateInfo } from './TaskCard';
import { AssigneeSelect, MemberAvatar, ROLE_LABELS } from './AssigneeSelect';
import '../../css/TaskModal.css';

export type TaskModalState =
  | { mode: 'view'; taskId: string }
  | { mode: 'edit'; taskId: string }
  | { mode: 'create'; columnId?: string }
  | null;

interface TaskModalProps {
  state: TaskModalState;
  onClose: () => void;
  /** Participantes ativos do projeto: só eles podem ser responsáveis (a API responde 422 para outros). */
  assigneeOptions?: AssigneeOption[];
}

export const TITLE_MIN = 3;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 1000;
/** Prazo máximo aceito: até 10 anos a partir de hoje (evita anos digitados errado, ex.: 20266). */
export const DUE_DATE_MAX_YEARS = 10;

const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

interface TaskFormValues {
  title: string;
  description: string;
  priority: TaskPriority;
  /** UUID do participante, '' (sem responsável) ou o id do responsável "órfão". */
  assigneeId: string;
  /** aaaa-mm-dd (formato do <input type="date">). */
  dueDate: string;
  columnId: string;
  withChecklist: boolean;
  checklist: SubTask[];
}

type TaskFormErrors = Partial<Record<keyof TaskFormValues, string>>;

/**
 * Responsável atual do card que não aparece na lista de participantes:
 * - `persisted: true`  → tem UUID salvo, mas a pessoa saiu do projeto (a API recusaria com 422);
 * - `persisted: false` → só temos o nome (dados de demonstração), então mantemos como está.
 */
interface OrphanAssignee {
  id: string;
  username: string;
  persisted: boolean;
}

function toDateInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function todayInput(): string {
  return toDateInput(new Date().toISOString());
}

function maxDueDateInput(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + DUE_DATE_MAX_YEARS);
  return toDateInput(date.toISOString());
}

/** Formato esperado pela API: ISO-8601 sem fuso, fim do dia. */
function toApiDueDate(date: string): string | null {
  return date ? `${date}T23:59:00` : null;
}

function findOrphan(task: Task | undefined, options: AssigneeOption[]): OrphanAssignee | null {
  if (!task) return null;
  if (task.assigneeId) {
    if (!options.length || options.some((m) => m.id === task.assigneeId)) return null;
    return { id: task.assigneeId, username: task.assignee ?? 'Usuário removido', persisted: true };
  }
  if (task.assignee && !options.some((m) => m.username === task.assignee)) {
    return { id: `name:${task.assignee}`, username: task.assignee, persisted: false };
  }
  return null;
}

function initialAssigneeId(task: Task | undefined, options: AssigneeOption[]): string {
  if (!task) return '';
  if (task.assigneeId) return task.assigneeId;
  if (task.assignee) {
    return options.find((m) => m.username === task.assignee)?.id ?? `name:${task.assignee}`;
  }
  return '';
}

/** Converte o valor do select em { assigneeId, assignee } para o contexto/API. */
function resolveAssignee(
  value: string,
  options: AssigneeOption[],
  orphan: OrphanAssignee | null,
): Pick<UpdateTaskInput, 'assigneeId' | 'assignee'> {
  const member = options.find((m) => m.id === value);
  if (member) return { assigneeId: member.id, assignee: member.username };
  if (orphan && value === orphan.id) {
    // Sem UUID (demonstração): não mexe no assigneeId, só mantém o nome.
    return { assigneeId: orphan.persisted ? orphan.id : undefined, assignee: orphan.username };
  }
  return { assigneeId: null, assignee: null };
}

export function validateTaskForm(
  values: TaskFormValues,
  options: {
    columnIds: string[];
    assigneeIds: string[];
    orphan?: OrphanAssignee | null;
    originalDueDate?: string;
  },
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

  if (values.assigneeId) {
    const isMember = options.assigneeIds.includes(values.assigneeId);
    const isOrphan = options.orphan?.id === values.assigneeId;
    if (isOrphan && options.orphan?.persisted) {
      errors.assigneeId = 'Essa pessoa não participa mais do projeto. Escolha outro responsável.';
    } else if (!isMember && !isOrphan) {
      errors.assigneeId = 'Escolha um responsável da lista de participantes.';
    }
  }

  if (values.dueDate) {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(values.dueDate) &&
      !Number.isNaN(new Date(`${values.dueDate}T00:00:00`).getTime());
    if (!valid) {
      errors.dueDate = 'Informe uma data válida.';
    } else if (values.dueDate < todayInput() && values.dueDate !== options.originalDueDate) {
      errors.dueDate = 'O prazo não pode ser uma data passada.';
    } else if (values.dueDate > maxDueDateInput()) {
      errors.dueDate = `Escolha um prazo de até ${DUE_DATE_MAX_YEARS} anos a partir de hoje.`;
    }
  }

  if (!options.columnIds.includes(values.columnId)) errors.columnId = 'Escolha uma coluna.';

  if (values.withChecklist && values.checklist.length === 0) {
    errors.checklist = 'Adicione pelo menos um item ou desmarque "Adicionar checklist".';
  }

  return errors;
}

/** Converte erros de validação da API (400/422) para os campos do formulário. */
function apiErrorsToForm(err: unknown, assigneeSelected: boolean): TaskFormErrors {
  const fields = getFieldErrors(err);
  const map: Record<string, keyof TaskFormValues> = {
    title: 'title',
    description: 'description',
    priority: 'priority',
    assigneeId: 'assigneeId',
    dueDate: 'dueDate',
    taskGroupId: 'columnId',
  };
  const errors: TaskFormErrors = {};
  for (const [field, message] of Object.entries(fields)) {
    const key = map[field];
    if (key) errors[key] = message;
  }
  // A API responde 422 quando o assigneeId não é participante ativo do projeto.
  if (!errors.assigneeId && assigneeSelected && isApiError(err) && err.isUnprocessable) {
    errors.assigneeId = 'O responsável precisa ser participante ativo do projeto.';
  }
  return errors;
}

/**
 * Algumas versões do backend ignoram `null` em assigneeId/dueDate no PUT e mantêm o valor anterior.
 * O contexto usa a resposta da API como verdade; aqui só avisamos o usuário quando isso acontece.
 */
function keptValuesNotice(
  sent: Pick<UpdateTaskInput, 'assigneeId' | 'dueDate'>,
  saved: Task,
): string {
  const keptAssignee = sent.assigneeId === null && Boolean(saved.assigneeId || saved.assignee);
  const keptDueDate = sent.dueDate === null && Boolean(saved.dueDate);
  if (!keptAssignee && !keptDueDate) return '';
  const what = keptAssignee && keptDueDate ? 'o responsável e o prazo anteriores' : keptAssignee ? 'o responsável anterior' : 'o prazo anterior';
  return `A API manteve ${what}: a remoção desses campos ainda não é suportada.`;
}

function initialValues(
  task: Task | undefined,
  columnId: string,
  assignees: AssigneeOption[],
): TaskFormValues {
  const checklist = task?.checklist ?? [];
  return {
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'medium',
    assigneeId: initialAssigneeId(task, assignees),
    dueDate: toDateInput(task?.dueDate),
    columnId: task?.columnId ?? columnId,
    withChecklist: checklist.length > 0,
    checklist,
  };
}

function sameChecklist(a: SubTask[], b: SubTask[]) {
  return a.length === b.length &&
    a.every((item, i) => item.id === b[i].id && item.completed === b[i].completed && item.title === b[i].title);
}

function counter(length: number, max: number) {
  return `${length}/${max} caracteres`;
}

export function TaskModal({ state, onClose, assigneeOptions = [] }: TaskModalProps) {
  const { columns, addTask, updateTask, saveTaskChecklist, moveTask, archiveTask } = useBoard();

  const [mode, setMode] = useState<'view' | 'edit' | 'create'>('view');
  const [values, setValues] = useState<TaskFormValues>(() => initialValues(undefined, '', []));
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  /** Aviso pós-salvamento (ex.: a API manteve um valor que o usuário removeu). */
  const [notice, setNotice] = useState('');

  const [tab, setTab] = useState<'info' | 'checklist'>('info');
  const [draftChecklist, setDraftChecklist] = useState<SubTask[]>([]);
  const [draftAssignee, setDraftAssignee] = useState('');
  const [assigneeError, setAssigneeError] = useState('');
  const [moveTo, setMoveTo] = useState('');
  const moveSelectRef = useRef<HTMLSelectElement>(null);

  const taskId = state && 'taskId' in state ? state.taskId : null;
  const task = useMemo(
    () => (taskId ? columns.flatMap((c) => c.tasks).find((t) => t.id === taskId) : undefined),
    [columns, taskId],
  );

  // Somente participantes reais (com UUID) podem ser escolhidos como responsável.
  const assignees = useMemo(() => {
    const byId = new Map<string, AssigneeOption>();
    for (const member of assigneeOptions) {
      if (member.id && member.username) byId.set(member.id, member);
    }
    return Array.from(byId.values()).sort((a, b) => a.username.localeCompare(b.username, 'pt-BR'));
  }, [assigneeOptions]);

  const orphan = useMemo(() => findOrphan(task, assignees), [task, assignees]);

  function resetDetails(current: Task | undefined) {
    setTab('info');
    setDraftChecklist(current?.checklist ?? []);
    setDraftAssignee(initialAssigneeId(current, assignees));
    setAssigneeError('');
    setMoveTo('');
    setSaveError('');
    setNotice('');
  }

  const stateKey = state ? `${state.mode}:${taskId ?? ('columnId' in state ? state.columnId : '')}` : '';
  useEffect(() => {
    if (!state) return;
    const defaultColumn = 'columnId' in state && state.columnId ? state.columnId : columns[0]?.id ?? '';
    setMode(state.mode);
    setValues(initialValues(task, defaultColumn, assignees));
    setErrors({});
    setSubmitted(false);
    resetDetails(task);
    // Só reinicia ao abrir outro card/modo; mudanças em `task` durante a edição não apagam o formulário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey]);

  useEffect(() => {
    if (state && state.mode !== 'create' && !task) onClose();
  }, [state, task, onClose]);

  if (!state) return null;

  const validationOptions = {
    columnIds: columns.map((c) => c.id),
    assigneeIds: assignees.map((m) => m.id),
    orphan: mode === 'create' ? null : orphan,
    originalDueDate: mode === 'edit' ? toDateInput(task?.dueDate) : undefined,
  };

  function setField<K extends keyof TaskFormValues>(field: K, value: TaskFormValues[K]) {
    const next = { ...values, [field]: value };
    setValues(next);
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

  function focusFirstInvalid() {
    window.setTimeout(() => {
      document.querySelector<HTMLElement>('.xp-task-form [aria-invalid="true"]')?.focus();
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSubmitted(true);
    setSaveError('');

    const found = validateTaskForm(values, validationOptions);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstInvalid();
      return;
    }

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      priority: values.priority,
      ...resolveAssignee(values.assigneeId, assignees, validationOptions.orphan ?? null),
      dueDate: toApiDueDate(values.dueDate),
      checklist: values.withChecklist ? values.checklist : [],
    };

    setSaving(true);
    try {
      if (mode === 'create') {
        await addTask(values.columnId, { ...payload, taskGroupId: values.columnId });
        onClose();
      } else if (task) {
        const savedTask = await updateTask(task.id, payload);
        resetDetails(savedTask);
        setNotice(keptValuesNotice(payload, savedTask));
        setMode('view');
      }
    } catch (err) {
      const fieldErrors = apiErrorsToForm(err, Boolean(payload.assigneeId));
      if (Object.keys(fieldErrors).length) {
        setErrors((prev) => ({ ...prev, ...fieldErrors }));
        focusFirstInvalid();
      }
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar o card.');
    } finally {
      setSaving(false);
    }
  }

  if (mode === 'view' && task) {
    const due = dueDateInfo(task.dueDate);
    const currentColumn = columns.find((c) => c.id === task.columnId);
    const otherColumns = columns.filter((c) => c.id !== task.columnId);
    const progress = checklistProgress(draftChecklist);
    const assigneeMember = assignees.find((m) => m.id === task.assigneeId);
    const checklistChanged = !sameChecklist(draftChecklist, task.checklist ?? []);
    const assigneeChanged = draftAssignee !== initialAssigneeId(task, assignees);
    const dirty = checklistChanged || assigneeChanged || Boolean(moveTo);

    async function saveDetails() {
      if (!task) return;

      if (assigneeChanged && draftAssignee && orphan?.persisted && draftAssignee === orphan.id) {
        setAssigneeError('Essa pessoa não participa mais do projeto. Escolha outro responsável.');
        return;
      }

      setSaving(true);
      setSaveError('');
      setNotice('');
      setAssigneeError('');
      try {
        if (assigneeChanged) {
          const saved = await updateTask(task.id, {
            title: task.title,
            description: task.description,
            priority: task.priority,
            dueDate: task.dueDate,
            ...resolveAssignee(draftAssignee, assignees, orphan),
          });
          // A resposta da API é a fonte da verdade (ex.: ela pode manter o responsável anterior).
          setDraftAssignee(initialAssigneeId(saved, assignees));
          setNotice(keptValuesNotice({ assigneeId: draftAssignee ? undefined : null }, saved));
        }
        if (checklistChanged) {
          const savedChecklist = await saveTaskChecklist(task.id, draftChecklist);
          setDraftChecklist(savedChecklist);
        }
        if (moveTo) {
          const target = columns.find((c) => c.id === moveTo);
          await moveTask(task.id, task.columnId, moveTo, target?.tasks.length ?? 0);
        }
        setMoveTo('');
      } catch (err) {
        const fieldErrors = apiErrorsToForm(err, Boolean(draftAssignee));
        if (fieldErrors.assigneeId) setAssigneeError(fieldErrors.assigneeId);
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

    function focusField(id: string) {
      setTab('info');
      window.setTimeout(() => document.getElementById(id)?.focus());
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
            <Button
              icon={<span className="xp-icon-ok">✔</span>}
              onClick={saveDetails}
              disabled={!dirty || saving}
              loading={saving}
            >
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
            <Button icon="✏️" onClick={startEdit} disabled={saving} block>
              Editar Tarefa
            </Button>
            <Button icon="👤" onClick={() => focusField('xp-task-quick-assignee')} disabled={saving} block>
              Alterar responsável
            </Button>
            <Button
              icon="🔁"
              onClick={() => focusField('xp-task-move')}
              disabled={!otherColumns.length || saving}
              block
            >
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
            {notice && <p className="xp-task-api-note" role="status">{notice}</p>}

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
                          <span className="xp-priority-icon" aria-hidden="true">
                            {PRIORITY_ICONS[task.priority]}
                          </span>{' '}
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </dd>

                      <dt>Responsável:</dt>
                      <dd className="xp-task-prop-icon">
                        {task.assignee ? (
                          <span className="xp-task-person">
                            <MemberAvatar name={task.assignee} size={22} />
                            <span>
                              <strong>{task.assignee}</strong>
                              {assigneeMember && (assigneeMember.email || assigneeMember.role) && (
                                <small>
                                  {[assigneeMember.email, assigneeMember.role && ROLE_LABELS[assigneeMember.role]]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </small>
                              )}
                              {orphan?.persisted && <small className="is-warning">Não participa mais do projeto</small>}
                            </span>
                          </span>
                        ) : (
                          <span className="xp-muted">Sem responsável</span>
                        )}
                      </dd>

                      <dt>Prazo:</dt>
                      <dd
                        className={`xp-task-prop-icon xp-task-due${
                          due?.overdue ? ' is-overdue' : due?.today ? ' is-today' : due?.soon ? ' is-soon' : ''
                        }`}
                      >
                        <span aria-hidden="true">🗓️</span>
                        {due ? (
                          <>
                            {due.label}
                            {due.relative && <span className="xp-due-relative">{due.relative}</span>}
                          </>
                        ) : (
                          <span className="xp-muted">Sem prazo</span>
                        )}
                      </dd>
                    </dl>
                  </div>

                  <div className="xp-task-info-side">
                    <Select label="Status" value={task.columnId} disabled>
                      <option value={task.columnId}>{currentColumn?.name ?? '—'}</option>
                    </Select>

                    <AssigneeSelect
                      id="xp-task-quick-assignee"
                      options={assignees}
                      orphan={orphan}
                      value={draftAssignee}
                      error={assigneeError}
                      disabled={saving}
                      onChange={(id) => {
                        setDraftAssignee(id);
                        setAssigneeError('');
                      }}
                    />

                    <div className="form-field xp-field">
                      <label htmlFor="xp-task-move">Movimentar para:</label>
                      <select
                        id="xp-task-move"
                        ref={moveSelectRef}
                        value={moveTo}
                        disabled={!otherColumns.length || saving}
                        onChange={(e) => setMoveTo(e.target.value)}
                      >
                        <option value="">Manter em {currentColumn?.name ?? 'coluna atual'}</option>
                        {otherColumns.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    {dirty && (
                      <span className="field-hint">Clique em "Salvar Alterações" para aplicar.</span>
                    )}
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
          hint={counter(values.title.trim().length, TITLE_MAX)}
          onChange={(e) => setField('title', e.target.value)}
        />

        <TextArea
          label="Descrição:"
          value={values.description}
          rows={2}
          error={errors.description}
          hint={values.description ? counter(values.description.trim().length, DESCRIPTION_MAX) : undefined}
          onChange={(e) => setField('description', e.target.value)}
        />

        <div className="xp-task-form-row">
          <Select
            label="Prioridade:"
            value={values.priority}
            error={errors.priority}
            startIcon={
              <span className={`xp-priority-icon xp-priority-text-${values.priority}`}>
                {PRIORITY_ICONS[values.priority]}
              </span>
            }
            onChange={(e) => setField('priority', e.target.value as TaskPriority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
            ))}
          </Select>

          <AssigneeSelect
            options={assignees}
            orphan={validationOptions.orphan}
            value={values.assigneeId}
            error={errors.assigneeId}
            disabled={saving}
            onChange={(id) => setField('assigneeId', id)}
          />

          <Input
            label="Prazo:"
            type="date"
            value={values.dueDate}
            min={isCreate ? todayInput() : undefined}
            max={maxDueDateInput()}
            error={errors.dueDate}
            hint={values.dueDate ? dueDateInfo(`${values.dueDate}T23:59:00`)?.relative || undefined : undefined}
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
            disabled={saving}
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
