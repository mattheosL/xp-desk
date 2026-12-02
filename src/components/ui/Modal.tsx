import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import '../../css/ui.css';

interface ModalProps {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  /** Conteúdo fixo no rodapé (ex.: botões de ação). */
  footer?: ReactNode;
  /** Largura máxima da janela. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Impede fechar pelo Esc / clique fora (ex.: enquanto salva). */
  busy?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Janela modal no estilo Windows XP.
 * - Renderizada em portal sobre a página, com fundo escurecido.
 * - Fecha com Esc, clique fora ou botão "X".
 * - Mantém o foco dentro da janela e devolve ao elemento de origem ao fechar.
 */
export function Modal({
  isOpen,
  title,
  children,
  onClose,
  footer,
  size = 'md',
  busy = false,
}: ModalProps) {
  const titleId = useId();
  const windowRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const node = windowRef.current;
    // Prioriza [data-autofocus]; senão, o primeiro campo (sem contar o botão "X").
    const first =
      node?.querySelector<HTMLElement>('[data-autofocus]') ??
      node?.querySelector<HTMLElement>('.window-body ' + FOCUSABLE.split(', ').join(', .window-body '));
    (first ?? node)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busyRef.current) {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="xp-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={windowRef}
        className={`window xp-modal xp-modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="title-bar">
          <div className="title-bar-text" id={titleId}>
            {title}
          </div>
          <div className="title-bar-controls">
            <button type="button" aria-label="Close" onClick={onClose} disabled={busy} />
          </div>
        </div>

        <div className="window-body xp-modal-body">{children}</div>

        {footer && <div className="xp-modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
