import type { ProjectRole } from '../../types/project';
import type { AssigneeOption } from '../../types/task';
import { Select } from '../ui/Input';
import '../../css/TaskModal.css';

export const ROLE_LABELS: Record<ProjectRole, string> = {
  OWNER: 'Proprietário',
  ADMIN: 'Administrador',
  MEMBER: 'Membro',
  VIEWER: 'Visitante',
};

const AVATAR_COLORS = ['#2a62c9', '#2f8a3a', '#b5582a', '#7a3fb0', '#1f8a8a', '#b03a63', '#6b6f1f'];

/** Iniciais exibidas no avatar: "Maria Souza" → "MS", "neto" → "NE". */
export function initials(name: string): string {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** A mesma pessoa sempre recebe a mesma cor, em qualquer card. */
function avatarColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function MemberAvatar({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <span
      className="xp-member-avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.42)),
        background: avatarColor(name),
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

interface AssigneeSelectProps {
  /** Participantes ativos do projeto (vindos de ProjectDetails → TaskModal). */
  options: AssigneeOption[];
  /** UUID do responsável selecionado ('' = sem responsável). */
  value: string;
  onChange: (assigneeId: string) => void;
  /**
   * Responsável atual do card que não está mais na lista de participantes
   * (ex.: removido do projeto). Aparece marcado para o usuário trocar.
   */
  orphan?: { id: string; username: string } | null;
  label?: string;
  error?: string;
  disabled?: boolean;
  id?: string;
}

export function AssigneeSelect({
  options,
  value,
  onChange,
  orphan,
  label = 'Responsável:',
  error,
  disabled,
  id,
}: AssigneeSelectProps) {
  const selected = options.find((member) => member.id === value);
  const showOrphan = Boolean(orphan && orphan.id === value && !selected);
  const selectedName = selected?.username ?? (showOrphan ? orphan?.username : undefined);

  let hint: string;
  if (selected) {
    hint = [selected.email, selected.role && ROLE_LABELS[selected.role]].filter(Boolean).join(' · ');
  } else if (!options.length) {
    hint = 'Nenhum participante disponível. Adicione membros ao projeto.';
  } else {
    hint = `${options.length} participante${options.length > 1 ? 's' : ''} disponíve${options.length > 1 ? 'is' : 'l'}.`;
  }

  return (
    <Select
      id={id}
      label={label}
      value={value}
      error={error}
      hint={hint || undefined}
      disabled={disabled}
      startIcon={selectedName ? <MemberAvatar name={selectedName} size={18} /> : <span className="xp-member-avatar is-empty" />}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Sem responsável</option>
      {showOrphan && orphan && (
        <option value={orphan.id}>{orphan.username} (não participa mais)</option>
      )}
      {options.map((member) => (
        <option key={member.id} value={member.id}>
          {member.username}
          {member.role ? ` (${ROLE_LABELS[member.role]})` : ''}
        </option>
      ))}
    </Select>
  );
}
