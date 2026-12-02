import { FiLoader } from 'react-icons/fi';

interface LoadingSpinnerProps {
  message?: string;
}
export function LoadingSpinner({ message = 'Carregando...' }: LoadingSpinnerProps) {
  return (
    <div className="status-message status-loading" role="status" aria-live="polite">
      <FiLoader className="hourglass-icon" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
