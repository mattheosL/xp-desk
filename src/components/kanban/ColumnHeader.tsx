import { useState } from 'react';
import type { BoardColumn } from '../../types/board';

interface ColumnHeaderProps {
  column: BoardColumn;
  taskCount: number;
  onOpenEditModal: () => void;
  onOpenAddCard: () => void;
  onArchive: () => Promise<void>;
}

export function ColumnHeader({
  column,
  taskCount,
  onOpenEditModal,
  onOpenAddCard,
  onArchive,
}: ColumnHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  async function handleArchiveClick() {
    setMenuOpen(false);
    setArchiving(true);
    try {
      await onArchive();
    } finally {
      setArchiving(false);
    }
  }


  return (
    <header className="xp-column__header">
      <h3 className="xp-column__title" title={`${column.name} (${taskCount})`}>
        {column.name} ({taskCount})
      </h3>

      <div className="xp-column__actions">
        <button
          type="button"
          className="xp-column__plus-btn"
          title="Adicionar card"
          aria-label={`Adicionar card em ${column.name}`}
          onClick={onOpenAddCard}
        >
          +
        </button>

        <div className="xp-column__menu-wrapper">
          <button
            type="button"
            className="xp-column__more-btn"
            title="Opções da coluna"
            aria-label={`Opções da coluna ${column.name}`}
            aria-expanded={menuOpen}
            disabled={archiving}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            •••
          </button>

          {menuOpen && (
            <div className="xp-column__dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenEditModal();
                }}
              >
                Renomear / Editar coluna
              </button>
              <button
                type="button"
                role="menuitem"
                className="xp-column__dropdown-danger"
                onClick={handleArchiveClick}
              >
                Arquivar coluna
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}