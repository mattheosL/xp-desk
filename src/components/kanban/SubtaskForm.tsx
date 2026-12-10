import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button';
import { SUBTASK_TITLE_MAX } from './SubtaskItem';

interface SubtaskFormProps {
  disabled?: boolean;
  existingTitles: string[];
  onAdd: (title: string) => Promise<void> | void;
}

export function SubtaskForm({
  disabled = false,
  existingTitles,
  onAdd,
}: SubtaskFormProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isLocked = disabled || submitting;

  async function handleAdd(event?: FormEvent) {
    event?.preventDefault();
    const title = draft.trim();

    if (!title) {
      setError('Digite o texto do item.');
      return;
    }
    if (title.length > SUBTASK_TITLE_MAX) {
      setError(`O item pode ter no máximo ${SUBTASK_TITLE_MAX} caracteres.`);
      return;
    }
    if (existingTitles.some((t) => t.toLowerCase() === title.toLowerCase())) {
      setError('Esse item já está na checklist.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onAdd(title);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar item.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="xp-checklist-add">
        <input
          type="text"
          value={draft}
          disabled={isLocked}
          maxLength={SUBTASK_TITLE_MAX + 1}
          placeholder="Novo item da checklist"
          aria-label="Novo item da checklist"
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              void handleAdd(event);
            }
          }}
        />
        <Button type="button" disabled={isLocked} onClick={() => void handleAdd()}>
          {submitting ? 'Adicionando...' : 'Adicionar'}
        </Button>
      </div>

      {error && (
        <span className="xp-field-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}