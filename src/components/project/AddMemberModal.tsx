
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { searchUsers } from '../../services/userService';

import type { UserSummary } from '../../types/user';
import type { AssignableProjectRole } from '../../types/project';

interface Props {
  excluded: string[];
  onClose: () => void;
  onSave: (
    user: UserSummary,
    role: AssignableProjectRole
  ) => Promise<void>;
}

export function AddMemberModal({ excluded, onClose, onSave }: Props) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [selected, setSelected] = useState<UserSummary | null>(null);
  const [role, setRole] = useState<AssignableProjectRole>('MEMBER');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    setUsers([]);
    setSelected(null);
    setError('');

    if (!query.trim()) {
      setLoading(false);
      return;
    }

    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const result = await searchUsers(query, {
          size: 50,
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setUsers(result.filter(user => user.isActive));
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Erro ao buscar usuários.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const available = users.filter(
    user => !excluded.includes(user.id)
  );

  const canSave = Boolean(
    selected && !excluded.includes(selected.id) && !busy && !loading
  );

  async function save() {
    if (!selected || !canSave) return;

    setBusy(true);
    setError('');

    try {
      await onSave(selected, role);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao adicionar participante.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      isOpen
      title="Adicionar participante"
      onClose={onClose}
      size="lg"
      busy={busy}
      footer={
        <>
          <button disabled={busy} onClick={onClose}>
            Cancelar
          </button>

          <button
            disabled={!canSave}
            onClick={() => void save()}
          >
            {busy ? 'Adicionando...' : 'Adicionar participante'}
          </button>
        </>
      }
    >
      <div className="pm-form pm-add-member-form">

        <div className="pm-add-field">
          <label htmlFor="pm-query">
            Buscar usuário ativo
          </label>

          <input
            id="pm-query"
            data-autofocus
            value={query}
            disabled={busy}
            placeholder="Digite o nome ou e-mail"
            onChange={event => setQuery(event.target.value)}
          />
        </div>

        {loading && (
          <p role="status">Buscando usuários...</p>
        )}

        {error && (
          <p role="alert" className="pm-error">
            {error}
          </p>
        )}

        {!loading && !error && query.trim() && !available.length && (
          <p>Nenhum usuário disponível encontrado.</p>
        )}

        {available.length > 0 && (
          <div className="pm-results">

            {available.map(user => {
              const isSelected = selected?.id === user.id;

              return (
                <button
                  key={user.id}
                  type="button"
                  className={`pm-result ${isSelected ? 'pm-result-selected' : ''}`}
                  aria-pressed={isSelected}
                  disabled={busy}
                  onClick={() => setSelected(user)}
                >
                  <span className="pm-result-avatar">
                    {user.username.slice(0, 2).toUpperCase()}
                  </span>

                  <span className="pm-result-info">
                    <strong>{user.username}</strong>
                    <small>{user.email}</small>
                  </span>

                  {isSelected && (
                    <span
                      className="pm-result-check"
                      aria-hidden="true"
                    >
                      ✓
                    </span>
                  )}
                </button>
              );
            })}

          </div>
        )}

        {selected && (
          <div className="pm-selected-user" role="status">
            <span aria-hidden="true">✓</span>

            <div>
              Usuário selecionado:
              <strong>{selected.username}</strong>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Limpar
            </button>
          </div>
        )}

        <div className="pm-add-field">
          <label htmlFor="pm-add-role">
            Papel no projeto
          </label>

          <select
            id="pm-add-role"
            value={role}
            disabled={busy}
            onChange={event =>
              setRole(event.target.value as AssignableProjectRole)
            }
          >
            <option value="MEMBER">Membro</option>
            <option value="ADMIN">Administrador</option>
            <option value="VIEWER">Visitante</option>
          </select>
        </div>

      </div>
    </Modal>
  );
}
