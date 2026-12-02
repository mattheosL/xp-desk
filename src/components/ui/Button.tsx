import type { ButtonHTMLAttributes, ReactNode } from 'react';
import '../../css/ui.css';

type ButtonVariant = 'primary' | 'default' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** primary: azul XP; default: botão cinza do xp.css; danger: ação destrutiva. */
  variant?: ButtonVariant;
  /** Ocupa toda a largura do contêiner (padrão dos formulários de login). */
  block?: boolean;
  /** Mostra estado de carregamento e desabilita o botão. */
  loading?: boolean;
  /** Ícone à esquerda do texto (emoji ou SVG). */
  icon?: ReactNode;
}

export function Button({
  children,
  className = '',
  variant = 'default',
  block = false,
  loading = false,
  icon,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const classes = [
    variant === 'primary' ? 'primary-action' : '',
    `xp-btn xp-btn-${variant}`,
    block ? 'xp-btn-block' : '',
    icon ? 'xp-btn-with-icon' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {icon && !loading && (
        <span className="xp-btn-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <span>{loading ? 'Aguarde...' : children}</span>
    </button>
  );
}
