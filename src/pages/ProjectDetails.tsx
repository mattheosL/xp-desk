import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiFolder } from 'react-icons/fi';
import { getProjectById, listBoards, listMembers } from '../services/projectService';
import { createBoard } from '../services/boardService';
import type { Project, ProjectBoard, ProjectMember } from '../types/project';
import type { AssigneeOption } from '../types/task';
import { BoardProvider } from '../contexts/BoardContext';
import { useBoard } from '../hooks/useBoard';
import { Board } from '../components/kanban/Board';
import { TaskModal, type TaskModalState } from '../components/kanban/TaskModal';
import { MOCK_BOARD } from '../mocks/kanbanMock';

import '../css/projects.css';
import '../css/Board.css';

export function ProjectDetails() {
  const { projectId, boardId } = useParams();
  const [tab, setTab] = useState('Geral');
  const activeTab = boardId ? 'Quadros' : tab;
  const [project, setProject] = useState<Project | null>(null);
  const [boards, setBoards] = useState<ProjectBoard[]>([]);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [newBoardName, setNewBoardName] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [boardError, setBoardError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setProject(null);
    setBoards([]);
    setMembers([]);
    if (!projectId) {
      setError('Projeto inválido.');
      setLoading(false);
      return;
    }
    Promise.all([getProjectById(projectId), listBoards(projectId), listMembers(projectId)]).then(([p, b, m]) => {
      if (active) {
        setProject(p);
        setBoards(b);
        setMembers(m);
      }
    }).catch(e => {
      if (active)
        setError(e instanceof Error ? e.message : 'Erro ao carregar projeto.');
    }).finally(() => {
      if (active)
        setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [projectId]);
  const memberOptions: AssigneeOption[] = members
    .map(member => ({
      id: member.userId || member.id,
      username: member.username,
    }))
    .filter(member => Boolean(member.id && member.username));

  async function handleCreateBoard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;

    const cleanName = newBoardName.trim();
    if (cleanName.length < 3 || cleanName.length > 30) {
      setBoardError('O nome do quadro deve ter entre 3 e 30 caracteres.');
      return;
    }

    setBoardError('');
    setCreatingBoard(true);
    try {
      const created = await createBoard({ name: cleanName, projectId });
      setBoards(prev => [
        ...prev,
        {
          id: created.id,
          name: created.name,
          colorHex: created.colorHex,
          isArchived: created.isArchived,
        },
      ]);
      setNewBoardName('');
    } catch (err) {
      setBoardError(err instanceof Error ? err.message : 'Erro ao criar quadro.');
    } finally {
      setCreatingBoard(false);
    }
  }

  if (boardId && project) {
    const validBoard = boardId === MOCK_BOARD.id || boards.some(item => item.id === boardId && !item.isArchived);
    return (
      <div className="projects-page xp-project-details xp-board-page">
        <Link to={`/app/projetos/${projectId}`} onClick={() => setTab('Quadros')}>← Voltar aos quadros</Link>
        {validBoard ? (
          <BoardProvider key={`${projectId}:${boardId}`} members={memberOptions}>
            <ProjectBoardView
              boardId={boardId}
              boards={boards.filter(item => !item.isArchived)}
              projectId={projectId!}
              members={memberOptions}
            />
          </BoardProvider>
        ) : <p role="alert">Quadro não encontrado ou arquivado neste projeto.</p>}
      </div>
    );
  }
  return (
    <div className="projects-page xp-project-details">
      <Link to="/app/projetos"><FiArrowLeft aria-hidden="true" /> Meus Projetos</Link>
      {loading && <p role="status">Carregando projeto...</p>}
      {error && <p className="projects-error" role="alert">
        {error}
      </p>}
      {project && <section className="window xp-detail-window">
        <div className="title-bar"><div className="title-bar-text">Detalhes do Projeto</div></div>
        <div className="window-body">
        <section className="projects-hero">
          <FiFolder className="projects-folder" aria-hidden="true" />
          <div>
            <h1>
              {project.name}
            </h1>
            <p>
              {project.archivedAt ? 'Projeto arquivado' : 'Projeto ativo'}
            </p>
          </div>
        </section>
        <nav className="xp-detail-tabs" aria-label="Seções do projeto">
          {['Geral', 'Membros', 'Quadros', 'Configurações'].map(name => (
            <Link key={name} to={`/app/projetos/${projectId}`} onClick={() => setTab(name)} aria-current={activeTab === name ? 'page' : undefined}>{name}</Link>
          ))}
        </nav>
        {activeTab === 'Geral' && <div className="xp-detail-grid">
          <section className="xp-detail-panel"><h2>Ações</h2><Link to="/app/projetos">Gerenciar projeto</Link><h2>Informações</h2><p>Criado em: {new Date(project.createdAt).toLocaleDateString('pt-BR')}</p></section>
          <section className="xp-detail-panel"><h2>Informações do Projeto</h2><div className="xp-detail-info"><span aria-hidden="true">📁</span><div><p><strong>Nome:</strong> {project.name}</p><p><strong>Status:</strong> {project.archivedAt ? 'Arquivado' : 'Ativo'}</p><p><strong>Membros:</strong> {members.length}</p></div></div></section>
        </div>}
        {activeTab === 'Configurações' && <section className="xp-detail-panel"><h2>Configurações</h2><Link to="/app/projetos">Gerenciar projeto</Link></section>}
        {activeTab === 'Quadros' && <>
        <section className="projects-archive">
          <h2>Quadros ({boards.length})</h2>
          <form className="kanban-board-controls" onSubmit={handleCreateBoard} style={{ marginBottom: '12px' }}>
            <input
              type="text"
              placeholder="Nome do novo quadro (3 a 30 caracteres)"
              aria-label="Nome do novo quadro"
              value={newBoardName}
              maxLength={30}
              disabled={creatingBoard}
              onChange={event => setNewBoardName(event.target.value)}
            />
            <button type="submit" disabled={creatingBoard}>
              {creatingBoard ? 'Criando...' : '+ Novo Quadro'}
            </button>
          </form>
          {boardError && <p className="projects-error" role="alert">{boardError}</p>}
          {boards.map(b => <div className="archive-row" key={b.id}>
            <strong>{b.name}</strong>
            {!b.isArchived && <Link to={`/app/projetos/${projectId}/quadros/${b.id}`}>Abrir quadro</Link>}
            <span>
              {b.isArchived ? 'Arquivado' : 'Ativo'}
            </span>
          </div>)}
          {!boards.length && <div className="archive-row">Nenhum quadro cadastrado.</div>}
        </section>
        <section className="kanban-board-controls">
          <Link to={`/app/projetos/${projectId}/quadros/${MOCK_BOARD.id}`}>Abrir quadro de demonstração</Link>
          {boardId && <Link to={`/app/projetos/${projectId}`}>Fechar quadro</Link>}
        </section>
        </>}
        {activeTab === 'Membros' && <section className="projects-archive">
          <h2>Membros ({members.length})</h2>
          {members.map(m => <div className="archive-row" key={m.userId}>
            <div>
              <strong>
                {m.username}
              </strong>
              <small>
                {m.email}
              </small>
            </div>
            <span>
              {({ OWNER: 'Proprietário', ADMIN: 'Administrador', MEMBER: 'Membro', VIEWER: 'Visitante' })[m.role]}
            </span>
          </div>)}
        </section>}
        </div>
      </section>}
    </div>
  );
}

interface ProjectBoardViewProps {
  boardId: string;
  boards: ProjectBoard[];
  projectId: string;
  members: AssigneeOption[];
}

function ProjectBoardView({ boardId, boards, projectId, members }: ProjectBoardViewProps) {
  const navigate = useNavigate();
  const { loadBoard, loading, error, board, dataSource } = useBoard();

  const [taskModal, setTaskModal] = useState<TaskModalState>(null);
  const closeTaskModal = useCallback(() => setTaskModal(null), []);

  useEffect(() => {
    void loadBoard(boardId);
  }, [boardId, loadBoard]);

  if (loading || (!board && !error)) return <p role="status">Carregando quadro...</p>;

  return (
    <div>
      {error && <p role="alert" className="projects-error">{error}</p>}

      {error && !board && (
        <button onClick={() => void loadBoard(boardId)}>Tentar novamente</button>
      )}

      {dataSource === 'mock' && (
        <p className="kanban-board-notice">
          Modo demonstração: dados simulados, sem persistência na API.
        </p>
      )}

      {board && (
        <Board
          onTaskClick={task => setTaskModal({ mode: 'view', taskId: task.id })}
          onCreateTask={columnId => setTaskModal({ mode: 'create', columnId })}
          boardOptions={boards}
          onBoardChange={id => navigate(`/app/projetos/${projectId}/quadros/${id}`)}
        />
      )}

      <TaskModal state={taskModal} onClose={closeTaskModal} assigneeOptions={members} />
    </div>
  );
}
