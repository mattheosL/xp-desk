import { useId, useMemo } from 'react';
import type { SubTask } from '../../types/task';
import { SubtaskForm } from './SubtaskForm';
import { SubtaskItem, SUBTASK_TITLE_MAX } from './SubtaskItem';
import '../../css/Checklist.css';

export const CHECKLIST_ITEM_MAX = SUBTASK_TITLE_MAX;

interface ChecklistProps {
  items: SubTask[];
  onChange?: (items: SubTask[]) => void;
  onAddItem?: (title: string) => Promise<void> | void;
  onToggleItem?: (id: string) => Promise<void> | void;
  onUpdateItemTitle?: (id: string, title: string) => Promise<void> | void;
  onRemoveItem?: (id: string) => Promise<void> | void;
  readOnly?: boolean;
  disabled?: boolean;
}

export function checklistProgress(items: SubTask[] = []) {
  const done = items.filter((item) => item.completed).length;
  const total = items.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function Checklist({
  items,
  onChange,
  onAddItem,
  onToggleItem,
  onUpdateItemTitle,
  onRemoveItem,
  readOnly = false,
  disabled = false,
}: ChecklistProps) {
  const baseId = useId();
  const { done, total, percent } = checklistProgress(items);

  const existingTitles = useMemo(
    () => items.map((item) => item.title),
    [items],
  );

  async function handleToggle(id: string) {
    if (onToggleItem) {
      await onToggleItem(id);
      return;
    }
    onChange?.(
      items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  }

  async function handleEdit(id: string, newTitle: string) {
    if (onUpdateItemTitle) {
      await onUpdateItemTitle(id, newTitle);
      return;
    }
    onChange?.(
      items.map((item) =>
        item.id === id ? { ...item, title: newTitle } : item,
      ),
    );
  }

  async function handleRemove(id: string) {
    if (onRemoveItem) {
      await onRemoveItem(id);
      return;
    }
    onChange?.(items.filter((item) => item.id !== id));
  }

  async function handleAdd(title: string) {
    if (onAddItem) {
      await onAddItem(title);
      return;
    }
    onChange?.([
      ...items,
      {
        id: `local-st-${crypto.randomUUID()}`,
        title,
        completed: false,
        position: items.length,
      },
    ]);
  }

  return (
    <fieldset className="xp-checklist" disabled={disabled}>
      <legend>
        Checklist{' '}
        {total > 0 && (
          <span className="xp-checklist-count">
            ({done}/{total})
          </span>
        )}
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

      {total === 0 && (
        <p className="xp-checklist-empty">Nenhum item na checklist.</p>
      )}

      <ul className="xp-checklist-items">
        {items.map((item, index) => (
          <SubtaskItem
            key={item.id}
            item={item}
            inputId={`${baseId}-item-${index}`}
            readOnly={readOnly}
            disabled={disabled}
            existingTitles={existingTitles}
            onToggle={handleToggle}
            onEdit={handleEdit}
            onRemove={handleRemove}
          />
        ))}
      </ul>

      {!readOnly && (
        <SubtaskForm
          disabled={disabled}
          existingTitles={existingTitles}
          onAdd={handleAdd}
        />
      )}
    </fieldset>
  );
}