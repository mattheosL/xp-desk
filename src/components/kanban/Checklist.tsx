import { useId, useState, type FormEvent } from 'react';
import type { SubTask } from '../../types/task';
import { Button } from '../ui/Button';

export const CHECKLIST_ITEM_MAX = 100;

interface ChecklistProps {
  items: SubTask[];
  onChange: (items: SubTask[]) => void;
  /** Só permite marcar/desmarcar (sem adicionar, renomear ou remover). */
  readOnly?: boolean;
  disabled?: boolean;
}

/** Quantos itens estão concluídos e o percentual (usado também no TaskCard). */
export function checklistProgress(items: SubTask[] = []) {
  const done = items.filter((item) => item.completed).length;
  const total = items.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Checklist (subtarefas) de um card.
 * Estado controlado: quem usa decide onde persistir (contexto / API).
 */
export function Checklist({ items, onChange, readOnly = false, disabled = false }: ChecklistProps) {
  const baseId = useId();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const { done, total, percent } = checklistProgress(items);

  function toggle(id: string) {
    onChange(items.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item)));
  }

  function remove(id: string) {
    onChange(items.filter((item) => item.id !== id));
  }

  function add(event?: FormEvent) {
    event?.preventDefault();
    const title = draft.trim();

    if (!title) {
      setError('Digite o texto do item.');
      return;
    }
    if (title.length > CHECKLIST_ITEM_MAX) {
      setError(`O item pode ter no máximo ${CHECKLIST_ITEM_MAX} caracteres.`);
      return;
    }
    if (items.some((item) => item.title.toLowerCase() === title.toLowerCase())) {
      setError('Esse item já está na checklist.');
      return;
    }

    // TODO(API): POST /api/v1/subtasks quando a checklist for persistida no backend.
    onChange([...items, { id: `local-st-${crypto.randomUUID()}`, title, completed: false }]);
    setDraft('');
    setError('');
  }

  return (
    <fieldset className="xp-checklist" disabled={disabled}>
      <legend>
        Checklist {total > 0 && <span className="xp-checklist-count">({done}/{total})</span>}
      </legend>

      {total > 0 && (
        <div
          className="xp-checklist-progress"
          role="progressbar"
          aria-label="Progresso da checklist"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      )}

      {total === 0 && <p className="xp-checklist-empty">Nenhum item na checklist.</p>}

      <ul className="xp-checklist-items">
        {items.map((item, index) => {
          const inputId = `${baseId}-item-${index}`;
          return (
            <li key={item.id} className={item.completed ? 'is-done' : undefined}>
              <input
                type="checkbox"
                id={inputId}
                checked={item.completed}
                onChange={() => toggle(item.id)}
              />
              <label htmlFor={inputId}>{item.title}</label>

              {!readOnly && (
                <button
                  type="button"
                  className="xp-checklist-remove"
                  onClick={() => remove(item.id)}
                  aria-label={`Remover item ${item.title}`}
                  title="Remover item"
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {!readOnly && (
        // Não é um <form> porque a checklist fica dentro do formulário do TaskModal.
        <div className="xp-checklist-add">
          <input
            type="text"
            value={draft}
            maxLength={CHECKLIST_ITEM_MAX + 1}
            placeholder="Novo item da checklist"
            aria-label="Novo item da checklist"
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error) setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') add(event);
            }}
          />
          <Button onClick={() => add()}>Adicionar</Button>
        </div>
      )}

      {error && (
        <span className="xp-field-error" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}
