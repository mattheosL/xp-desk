import { useEffect, useState, type FormEvent } from 'react';
import { useBoard } from '../../hooks/useBoard';
import type { BoardColumn } from '../../types/board';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface ColumnFormModalProps {
  isOpen: boolean;
  boardId: string;
  column?: BoardColumn | null;
  onClose: () => void;
}

export function ColumnFormModal({
  isOpen,
  boardId,
  column = null,
  onClose,
}: ColumnFormModalProps) {
  const { addColumn, renameColumn, archiveColumn } = useBoard();

  const isEditMode = Boolean(column);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(column?.name ?? '');
      setError(null);
    }
  }, [isOpen, column]);

  if (!isOpen) {
    return null;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setError('Digite o nome da coluna.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditMode && column) {
        await renameColumn(column.id, cleanName);
      } else {
        await addColumn({
          name: cleanName,
          boardId,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar coluna.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleArchive() {
    if (!column) return;
    setError(null);
    setSubmitting(true);
    try {
      await archiveColumn(column.id);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao arquivar coluna.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="xp-modal-backdrop" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <Modal
          isOpen={isOpen}
          title={isEditMode ? 'Editar Coluna' : 'Nova Coluna'}
          onClose={onClose}
        >
          <form className="xp-column-modal-form" onSubmit={handleSubmit}>
            <label className="xp-form-label">
              <span>Nome da coluna:</span>
              <Input
                type="text"
                placeholder="Ex.: Em Revisão"
                value={name}
                disabled={submitting}
                autoFocus
                onChange={(e) => setName(e.target.value)}
              />
            </label>

            {error && <p className="xp-form-error">{error}</p>}

            <div className="xp-column-modal-actions">
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? 'Salvando...'
                  : isEditMode
                    ? 'Salvar Alterações'
                    : 'Criar Coluna'}
              </Button>

              <button
                type="button"
                className="xp-secondary-btn"
                disabled={submitting}
                onClick={onClose}
              >
                Cancelar
              </button>

              {isEditMode && (
                <button
                  type="button"
                  className="xp-danger-btn"
                  disabled={submitting}
                  onClick={handleArchive}
                >
                  Arquivar Coluna
                </button>
              )}
            </div>
          </form>
        </Modal>
      </div>
    </div>
  );
}