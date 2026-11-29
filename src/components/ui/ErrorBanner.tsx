import { FiAlertCircle, FiX } from 'react-icons/fi';

interface ErrorBannerProps {
  message: string;
  onDismiss?: () => void;
}
export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div className="status-message status-error" role="alert">
      <FiAlertCircle className="status-icon" aria-hidden="true" />
      <span className="status-text">{message}</span>
      {onDismiss && (
        <button type="button" className="status-dismiss" onClick={onDismiss} aria-label="Fechar">
          <FiX aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
