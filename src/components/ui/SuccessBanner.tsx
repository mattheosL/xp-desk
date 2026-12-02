import { FiCheckCircle, FiX } from 'react-icons/fi';

interface SuccessBannerProps {
  message: string;
  onDismiss?: () => void;
}
export function SuccessBanner({ message, onDismiss }: SuccessBannerProps) {
  if (!message) return null;

  return (
    <div className="status-message status-success" role="status">
      <FiCheckCircle className="status-icon" aria-hidden="true" />
      <span className="status-text">{message}</span>
      {onDismiss && (
        <button type="button" className="status-dismiss" onClick={onDismiss} aria-label="Fechar">
          <FiX aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
