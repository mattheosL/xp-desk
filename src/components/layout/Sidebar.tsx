
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import '../../css/Sidebar.css';

const iconProps = {
  className: 'nav-icon',
  'aria-hidden': true as const,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function FiColumns() {
  return <svg {...iconProps}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18" /></svg>;
}

function FiFolder() {
  return <svg {...iconProps}><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;
}

function FiHome() {
  return <svg {...iconProps}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" /></svg>;
}

function FiLogOut() {
  return <svg {...iconProps}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>;
}

function FiUser() {
  return <svg {...iconProps}><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2z" /></svg>;
}

export function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <aside className="app-sidebar" aria-label="Navegação principal">
      <div className="sidebar-caption">ESPAÇO DE TRABALHO</div>

      <nav className="sidebar-nav">
        <NavLink
          to="/app"
          end
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'active' : ''}`
          }
        >
          <FiHome />
          <span>Visão geral</span>
        </NavLink>

        <NavLink
          to="/app/projetos"
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'active' : ''}`
          }
        >
          <FiFolder />
          <span>Projetos</span>
        </NavLink>

        <span
          className="sidebar-link sidebar-link--disabled"
          aria-disabled="true"
        >
          <FiColumns />
          <span>Quadros Kanban</span>
          <span className="nav-soon">EM BREVE</span>
        </span>

        <NavLink
          to="/app/perfil"
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'active' : ''}`
          }
        >
          <FiUser />
          <span>Perfil</span>
        </NavLink>
      </nav>

      <div className="sidebar-note"></div>

      <button
        type="button"
        className="sidebar-link sidebar-link--logout"
        onClick={handleLogout}
      >
        <FiLogOut />
        <span>Sair</span>
      </button>

      <div className="sidebar-version">
        SPRINT 02 / USUÁRIO E PROJETOS
      </div>
    </aside>
  );
}
