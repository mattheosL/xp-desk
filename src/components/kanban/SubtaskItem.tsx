import { useState, type KeyboardEvent } from 'react';
import type { SubTask } from '../../types/task';

export const SUBTASK_TITLE_MAX = 100;

interface SubtaskItemProps {
  item: SubTask;
  inputId: string;
  readOnly?: boolean;
  disabled?: boolean;
  existingTitles: string[];
  onToggle: (id: string) => Promise<void> | void;
  onEdit: (id: string, newTitle: string) => Promise<void> | void;
  onRemove: (id: string) => Promise<void> | void;
}

export function SubtaskItem({
  item,
  inputId,
  readOnly = false,
  disabled = false,
  existingTitles,
  onToggle,
  onEdit,
  onRemove,
}: SubtaskItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(item.title);
  const [editError, setEditError] = useState('');
  const [busy, setBusy] = useState(false);

  const isLocked = disabled || busy;

  function startEditing() {
    if (readOnly || isLocked) return;
    setDraftTitle(item.title);
    setEditError('');
    setIsEditing(true);
  }

  function cancelEditing() {
    setDraftTitle(item.title);
    setEditError('');
    setIsEditing(false);
  }

  async function saveEditing() {
    const clean = draftTitle.trim();

    if (!clean) {
      setEditError('Digite o texto do item.');
      return;
    }
    if (clean.length > SUBTASK_TITLE_MAX) {
      setEditError(`O item pode ter no máximo ${SUBTASK_TITLE_MAX} caracteres.`);
      return;
    }
    if (
      clean.toLowerCase() !== item.title.toLowerCase() &&
      existingTitles.some((t) => t.toLowerCase() === clean.toLowerCase())
    ) {
      setEditError('Esse item já está na checklist.');
      return;
    }

    if (clean === item.title) {
      cancelEditing();
      return;
    }

    setEditError('');
    setBusy(true);
    try {
      await onEdit(item.id, clean);
      setIsEditing(false);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erro ao editar item.');
    } finally {
      setBusy(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void saveEditing();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditing();
    }
  }

  async function handleToggle() {
    if (isLocked) return;
    setBusy(true);
    try {
      await onToggle(item.id);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (isLocked) return;
    setBusy(true);
    try {
      await onRemove(item.id);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={item.completed ? 'is-done' : undefined}>
      {isEditing ? (
        <div className="xp-checklist-edit">
          <input
            type="text"
            value={draftTitle}
            maxLength={SUBTASK_TITLE_MAX + 1}
            disabled={isLocked}
            autoFocus
            aria-label={`Editar item ${item.title}`}
            aria-invalid={editError ? true : undefined}
            onChange={(e) => {
              setDraftTitle(e.target.value);
              if (editError) setEditError('');
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="xp-checklist-save"
            disabled={isLocked}
            onClick={() => void saveEditing()}
            title="Salvar alteração"
            aria-label="Salvar alteração"
          >
            ✓
          </button>
          <button
            type="button"
            className="xp-checklist-cancel"
            disabled={isLocked}
            onClick={cancelEditing}
            title="Cancelar edição"
            aria-label="Cancelar edição"
          >
            ✕
          </button>
          {editError && (
            <span className="xp-field-error" role="alert">
              {editError}
            </span>
          )}
        </div>
      ) : (
        <>
          <input
            type="checkbox"
            id={inputId}
            checked={item.completed}
            disabled={isLocked}
            onChange={() => void handleToggle()}
          />
          <label
            htmlFor={inputId}
            onDoubleClick={(e) => {
              if (!readOnly) {
                e.preventDefault();
                startEditing();
              }
            }}
          >
            {item.title}
          </label>

          {!readOnly && (
            <div className="xp-checklist-item-actions">
              <button
                type="button"
                className="xp-checklist-edit-btn"
                disabled={isLocked}
                onClick={startEditing}
                aria-label={`Editar item ${item.title}`}
                title="Editar item"
              >
                ✎
              </button>
              <button
                type="button"
                className="xp-checklist-remove"
                disabled={isLocked}
                onClick={() => void handleRemove()}
                aria-label={`Remover item ${item.title}`}
                title="Remover item"
              >
                ×
              </button>
            </div>
          )}
        </>
      )}
    </li>
  );
}