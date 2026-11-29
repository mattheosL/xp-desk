import { useContext } from 'react';
import { BoardContext, type BoardContextValue } from '../contexts/BoardContext';

/**
 * Hook para acessar o BoardContext.
 * Deve ser utilizado dentro de um <BoardProvider>.
 */
export function useBoard(): BoardContextValue {
  const context = useContext(BoardContext);
  if (!context) {
    throw new Error('useBoard deve ser utilizado dentro de um BoardProvider.');
  }
  return context;
}
