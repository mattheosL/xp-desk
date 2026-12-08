import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { addMember, removeMember, updateMemberRole } from '../../services/projectService';
import type { Project, ProjectMember } from '../../types/project';
import { MemberCard } from './MemberCard';
import { AddMemberModal } from './AddMemberModal';
import { EditMemberModal } from './EditMemberModal';
import { Modal } from '../ui/Modal';
import '../../css/ProjectMembers.css';

interface Props {
  project: Project;
  members: ProjectMember[];
  loading: boolean;
  error: string;
  source: 'api' | 'mock';
  onChange: (members: ProjectMember[]) => void;
  onRetry: () => void;
}

export function ProjectMembersPanel({ project, members, loading, error, source, onChange, onRetry }: Props) {
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ProjectMember | null>(null);
  const [removing, setRemoving] = useState<ProjectMember | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');
  const role = members.find(member => member.userId === user?.id)?.role ?? project.role;
  const canManage = source === 'api' && !project.archivedAt && (project.ownerId === user?.id || role === 'OWNER' || role === 'ADMIN');
  async function confirmRemove() {
    if (!removing || busy) return;
    setBusy(true); setActionError(''); setSuccess('');
    try {
      await removeMember(project.id, removing.userId);
      onChange(members.filter(member => member.userId !== removing.userId));
      setRemoving(null); setSuccess('Participante removido.');
    } catch (err) { setActionError(err instanceof Error ? err.message : 'Erro ao remover participante.'); }
    finally { setBusy(false); }
  }
  return <section className="pm-panel">
    <header className="pm-heading"><div><h2>Participantes ({members.length})</h2><p>Gerencie os membros e suas permissões no projeto.</p></div>{canManage && <button disabled={loading || !!error} onClick={() => { setSuccess(''); setAdding(true); }}>+ Adicionar participante</button>}</header>
    {source === 'mock' && <p className="pm-notice">Modo demonstração: gerenciamento disponível apenas em projetos conectados à API.</p>}
    {success && <p role="status" className="pm-success">{success}</p>}
    {loading ? <p role="status">Carregando participantes...</p> : error ? <div role="alert" className="pm-error">{error} <button onClick={onRetry}>Tentar novamente</button></div> : !members.length ? <p>Nenhum participante encontrado.</p> : <div className="pm-list">{members.map(member => <MemberCard key={member.userId} member={member} canManage={canManage && member.userId !== user?.id} onEdit={() => { setSuccess(''); setEditing(member); }} onRemove={() => { setSuccess(''); setActionError(''); setRemoving(member); }} />)}</div>}
    {adding && <AddMemberModal excluded={members.map(member => member.userId)} onClose={() => setAdding(false)} onSave={async (account, newRole) => {
      await addMember(project.id, { userId: account.id, role: newRole });
      onChange([...members, { id: account.id, userId: account.id, username: account.username, email: account.email, role: newRole }]); setSuccess('Participante adicionado.');
    }} />}
    {editing && <EditMemberModal member={editing} onClose={() => setEditing(null)} onSave={async newRole => {
      await updateMemberRole(project.id, editing.userId, newRole);
      onChange(members.map(member => member.userId === editing.userId ? { ...member, role: newRole } : member)); setSuccess('Papel atualizado.');
    }} />}
    {removing && <Modal isOpen title="Remover participante" busy={busy} onClose={() => setRemoving(null)} footer={<><button disabled={busy} onClick={() => setRemoving(null)}>Cancelar</button><button disabled={busy} onClick={() => void confirmRemove()}>{busy ? 'Removendo...' : 'Remover'}</button></>}><div className="pm-form"><p>Remover {removing.username} deste projeto?</p>{actionError && <p role="alert" className="pm-error">{actionError}</p>}</div></Modal>}
  </section>;
}
