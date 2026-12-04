import type { BoardColumn } from '../../types/board';
import { PlusButton } from '../ui/PlusButton';

interface ColumnHeaderProps {
  column: BoardColumn;
  taskCount: number;
  onOpenEditModal: () => void;
  onOpenAddCard: () => void;
}

export function ColumnHeader({
  column,
  taskCount,
  onOpenEditModal,
  onOpenAddCard,
}: ColumnHeaderProps) {
  return (
    <header className="xp-column__header">
      <h3
        className="xp-column__title"
        title="Clique para editar ou arquivar esta coluna"
        onClick={onOpenEditModal}
      >
        {column.name} ({taskCount})
      </h3>

      <PlusButton
        title="Adicionar card"
        aria-label={`Adicionar card em ${column.name}`}
        onClick={onOpenAddCard}
      />
    </header>
  );
}