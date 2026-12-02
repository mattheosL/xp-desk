import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import '../../css/ui.css';

interface FieldProps {
  /** Rótulo visível do campo. */
  label?: string;
  /** Mensagem de erro de validação (deixa o campo inválido). */
  error?: string;
  /** Texto de ajuda abaixo do campo. */
  hint?: ReactNode;
}

interface FieldWrapperProps extends FieldProps {
  id: string;
  required?: boolean;
  children: ReactNode;
}

function FieldWrapper({ id, label, error, hint, required, children }: FieldWrapperProps) {
  return (
    <div className={`form-field xp-field${error ? ' xp-field-invalid' : ''}`}>
      {label && (
        <label htmlFor={id}>
          {label}
          {required && <span className="xp-field-required" aria-hidden="true"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <span className="xp-field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : (
        hint && (
          <span className="field-hint" id={`${id}-hint`}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps;

/** Campo de texto com rótulo, ajuda e mensagem de erro acessíveis. */
export function Input({ label, error, hint, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={props.required}>
      <input
        id={fieldId}
        className={className || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        {...props}
      />
    </FieldWrapper>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps;

/** Variante multilinha do Input (mesmo visual e validação). */
export function TextArea({ label, error, hint, id, className = '', ...props }: TextAreaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={props.required}>
      <textarea
        id={fieldId}
        className={className || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        {...props}
      />
    </FieldWrapper>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> &
  FieldProps & {
    /** Ícone exibido dentro do campo, à esquerda (ex.: avatar). */
    startIcon?: ReactNode;
  };

/** Lista de opções com o mesmo rótulo/erro do Input. */
export function Select({ label, error, hint, id, startIcon, children, ...props }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const select = (
    <select
      id={fieldId}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(fieldId, error, hint)}
      {...props}
    >
      {children}
    </select>
  );

  return (
    <FieldWrapper id={fieldId} label={label} error={error} hint={hint} required={props.required}>
      {startIcon ? (
        <span className="xp-field-prefixed">
          <span className="xp-field-prefix" aria-hidden="true">{startIcon}</span>
          {select}
        </span>
      ) : (
        select
      )}
    </FieldWrapper>
  );
}
