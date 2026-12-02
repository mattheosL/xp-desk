
import { NavLink, useNavigate } from 'react-router-dom';
import { FiColumns, FiFolder, FiHome, FiLogOut, FiUser } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';
import '../../css/Sidebar.css';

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
          <FiHome className="nav-icon" aria-hidden="true" />
          <span>Visão geral</span>
        </NavLink>

        <NavLink
          to="/app/projetos"
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'active' : ''}`
          }
        >
          <FiFolder className="nav-icon" aria-hidden="true" />
          <span>Projetos</span>
        </NavLink>

        <span
          className="sidebar-link sidebar-link--disabled"
          aria-disabled="true"
        >
          <FiColumns className="nav-icon" aria-hidden="true" />
          <span>Quadros Kanban</span>
          <span className="nav-soon">EM BREVE</span>
        </span>

        <NavLink
          to="/app/perfil"
          className={({ isActive }) =>
            `sidebar-link ${isActive ? 'active' : ''}`
          }
        >
          <FiUser className="nav-icon" aria-hidden="true" />
          <span>Perfil</span>
        </NavLink>
      </nav>

      <div className="sidebar-note"></div>

      <button
        type="button"
        className="sidebar-link sidebar-link--logout"
        onClick={handleLogout}
      >
        <FiLogOut className="nav-icon" aria-hidden="true" />
        <span>Sair</span>
      </button>

      <div className="sidebar-version">
        SPRINT 02 / USUÁRIO E PROJETOS
      </div>
    </aside>
  );
}
