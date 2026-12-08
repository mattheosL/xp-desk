import type { ProjectMember, ProjectRole } from '../../types/project';

export const roleLabels: Record<ProjectRole, string> = {
  OWNER: 'Proprietário', ADMIN: 'Administrador', MEMBER: 'Membro', VIEWER: 'Visitante'
};

interface Props {
  member: ProjectMember;
  canManage: boolean;
  onEdit: () => void;
  onRemove: () => void;
}

export function MemberCard({ member, canManage, onEdit, onRemove }: Props) {
  return <article className="pm-card">
    <span className="pm-avatar" aria-hidden="true">{member.username.slice(0, 2).toUpperCase()}</span>
    <div className="pm-info"><strong>{member.username}</strong><span>{member.email}</span>
      {member.joinedAt && <small>Desde {new Date(member.joinedAt).toLocaleDateString('pt-BR')}</small>}
    </div>
    <span className="pm-role">{roleLabels[member.role]}</span>
    {canManage && member.role !== 'OWNER' && <div className="pm-actions">
      <button onClick={onEdit}>Alterar papel</button><button onClick={onRemove}>Remover</button>
    </div>}
  </article>;
}
