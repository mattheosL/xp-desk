import type { ButtonHTMLAttributes } from 'react';

interface PlusButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: number;
}

export function PlusButton({
  size = 15,
  className = '',
  title = 'Adicionar',
  ...props
}: PlusButtonProps) {
  return (
    <button
      type="button"
      title={title}
      aria-label={props['aria-label'] ?? title}
      className={`xp-column__plus-btn ${className}`.trim()}
      {...props}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M8 2V14M2 8H14"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="square"
        />
      </svg>
    </button>
  );
}