import { useState } from 'react';
import { Modal } from '../ui/Modal';
import type { AssignableProjectRole, ProjectMember } from '../../types/project';

interface Props { member: ProjectMember; onClose: () => void; onSave: (role: AssignableProjectRole) => Promise<void> }

export function EditMemberModal({ member, onClose, onSave }: Props) {
  const [role, setRole] = useState<AssignableProjectRole>(member.role === 'OWNER' ? 'MEMBER' : member.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    setBusy(true); setError('');
    try { await onSave(role); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Erro ao alterar papel.'); }
    finally { setBusy(false); }
  }
  return <Modal isOpen title="Alterar papel" busy={busy} onClose={onClose} footer={<><button disabled={busy} onClick={onClose}>Cancelar</button><button disabled={busy || role === member.role} onClick={() => void save()}>{busy ? 'Salvando...' : 'Salvar'}</button></>}>
    <div className="pm-form"><p>{member.username} — {member.email}</p><label htmlFor="pm-edit-role">Novo papel</label><select id="pm-edit-role" value={role} disabled={busy} onChange={event => setRole(event.target.value as AssignableProjectRole)}><option value="MEMBER">Membro</option><option value="ADMIN">Administrador</option><option value="VIEWER">Visitante</option></select>{error && <p role="alert" className="pm-error">{error}</p>}</div>
  </Modal>;
}
