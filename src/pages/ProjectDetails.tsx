
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiFolder,
  FiUsers,
  FiGrid,
  FiSettings,
  FiHome,
  FiCalendar,
} from 'react-icons/fi';

import { useProjectDetails } from '../hooks/useProjectDetails';
import type { ProjectBoard } from '../types/project';
import type { AssigneeOption } from '../types/task';

import { BoardProvider } from '../contexts/BoardContext';
import { useBoard } from '../hooks/useBoard';
import { Board } from '../components/kanban/Board';
import { TaskModal, type TaskModalState } from '../components/kanban/TaskModal';
import { MOCK_BOARD } from '../mocks/kanbanMock';
import { ProjectMembersPanel } from '../components/project/ProjectMembersPanel';
import { BoardAppearanceModal } from '../components/kanban/BoardAppearanceModal';

import '../css/projects.css';
import '../css/Board.css';
import '../css/ProjectDetails.css';

interface BoardAppearance {
  name: string;
  colorHex: string;
}

export function ProjectDetails() {
  const { projectId, boardId } = useParams();

  const [tab, setTab] = useState('Geral');
  const [isCreateBoardOpen, setIsCreateBoardOpen] = useState(false);

  const activeTab = boardId ? 'Quadros' : tab;

  const {
    project,
    boards,
    members,
    setMembers,
    reload,
    source,
    loading,
    error,
    createBoard,
    updateBoard,
  } = useProjectDetails(projectId);

  const memberOptions: AssigneeOption[] = members
    .map(member => ({
      id: member.userId || member.id,
      username: member.username,
      email: member.email,
      role: member.role,
    }))
    .filter(member => Boolean(member.id && member.username));

  async function handleCreateBoard(data: BoardAppearance) {
    await createBoard(data);
  }

  if (boardId && project) {
    const validBoard =
      boardId === MOCK_BOARD.id ||
      boards.some(item => item.id === boardId && !item.isArchived);

    return (
      <div className="projects-page xp-project-details xp-board-page">

        <Link
          to={`/app/projetos/${projectId}`}
          onClick={() => setTab('Quadros')}
        >
          ← Voltar aos quadros
        </Link>

        {validBoard ? (
          <BoardProvider
            key={`${projectId}:${boardId}`}
            members={memberOptions}
          >
            <ProjectBoardView
              boardId={boardId}
              boards={boards.filter(item => !item.isArchived)}
              projectId={projectId!}
              members={memberOptions}
              onUpdateAppearance={async data => {
                await updateBoard(boardId, data);
              }}
            />
          </BoardProvider>
        ) : (
          <p role="alert">
            Quadro não encontrado ou arquivado neste projeto.
          </p>
        )}

      </div>
    );
  }

  return (
    <div className="projects-page xp-project-details">

      <nav className="detail-navigation" aria-label="Navegação">
        <Link to="/app">
          <FiHome /> Visão geral
        </Link>

        <span aria-hidden="true">/</span>

        <Link to="/app/projetos">
          <FiArrowLeft /> Meus Projetos
        </Link>
      </nav>

      {loading && (
        <p role="status">Carregando projeto...</p>
      )}

      {error && (
        <p className="projects-error" role="alert">
          {error}

          <button onClick={() => void reload()}>
            Tentar novamente
          </button>
        </p>
      )}

      {source === 'mock' && (
        <p className="kanban-board-notice">
          Modo demonstração: dados simulados, sem persistência na API.
        </p>
      )}

      {project && (
        <section className="window xp-detail-window">

          <div className="title-bar">
            <div className="title-bar-text">
              Detalhes do Projeto
            </div>
          </div>

          <div className="window-body">

            <section className="projects-hero">
              <FiFolder
                className="projects-folder"
                aria-hidden="true"
              />

              <div>
                <h1>{project.name}</h1>
                <p>
                  {project.archivedAt
                    ? 'Projeto arquivado'
                    : 'Projeto ativo'}
                </p>
              </div>
            </section>

            <nav
              className="xp-detail-tabs"
              aria-label="Seções do projeto"
            >
              {['Geral', 'Membros', 'Quadros', 'Configurações'].map(name => (
                <Link
                  key={name}
                  to={`/app/projetos/${projectId}`}
                  onClick={() => setTab(name)}
                  aria-current={activeTab === name ? 'page' : undefined}
                >
                  {name}
                </Link>
              ))}
            </nav>

            {/* Visão geral do projeto */}

            {activeTab === 'Geral' && (
              <div className="detail-overview">

                <div className="detail-stats">

                  <button
                    type="button"
                    onClick={() => setTab('Membros')}
                  >
                    <FiUsers aria-hidden="true" />

                    <span>
                      Participantes
                      <strong>{members.length}</strong>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('Quadros')}
                  >
                    <FiGrid aria-hidden="true" />

                    <span>
                      Quadros ativos
                      <strong>
                        {boards.filter(board => !board.isArchived).length}
                      </strong>
                    </span>
                  </button>

                  <div>
                    <FiCalendar aria-hidden="true" />

                    <span>
                      Criado em
                      <strong>
                        {new Date(project.createdAt).toLocaleDateString('pt-BR')}
                      </strong>
                    </span>
                  </div>

                </div>

                <div className="xp-detail-grid">

                  <section className="xp-detail-panel">
                    <h2>Informações do projeto</h2>

                    <dl className="detail-facts">
                      <dt>Nome</dt>
                      <dd>{project.name}</dd>

                      <dt>Status</dt>

                      <dd>
                        <span
                          className={
                            project.archivedAt
                              ? 'detail-status archived'
                              : 'detail-status'
                          }
                        >
                          {project.archivedAt ? 'Arquivado' : 'Ativo'}
                        </span>
                      </dd>
                    </dl>
                  </section>

                  <section className="xp-detail-panel detail-actions">
                    <h2>Ações rápidas</h2>

                    <button
                      type="button"
                      onClick={() => setTab('Quadros')}
                    >
                      <FiGrid /> Acessar quadros
                    </button>

                    <button
                      type="button"
                      onClick={() => setTab('Membros')}
                    >
                      <FiUsers /> Gerenciar participantes
                    </button>

                    <Link to="/app/projetos">
                      <FiSettings /> Gerenciar projeto
                    </Link>
                  </section>

                </div>

              </div>
            )}

            {/* Configurações */}

            {activeTab === 'Configurações' && (
              <section className="xp-detail-panel">
                <h2>Configurações</h2>

                <Link to="/app/projetos">
                  Gerenciar projeto
                </Link>
              </section>
            )}

            {/* Gerenciamento dos quadros */}

            {activeTab === 'Quadros' && (
              <>
                <section className="projects-archive">

                  <h2>Quadros ({boards.length})</h2>

                  <div
                    className="kanban-board-controls"
                    style={{ marginBottom: '16px' }}
                  >
                    <button
                      type="button"
                      onClick={() => setIsCreateBoardOpen(true)}
                    >
                      + Novo Quadro
                    </button>
                  </div>

                  {boards.map(board => (
                    <div className="archive-row" key={board.id}>

                      <strong
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                        }}
                      >
                        <span
                          style={{
                            width: '26px',
                            height: '26px',
                            backgroundColor: board.colorHex || '#dbe7f7',
                            border: '1px solid #9da9b8',
                            borderRadius: '4px',
                            flexShrink: 0,
                          }}
                          aria-hidden="true"
                        />

                        {board.name}
                      </strong>

                      {!board.isArchived && (
                        <Link
                          to={`/app/projetos/${projectId}/quadros/${board.id}`}
                        >
                          Abrir quadro
                        </Link>
                      )}

                      <span>
                        {board.isArchived ? 'Arquivado' : 'Ativo'}
                      </span>

                    </div>
                  ))}

                  {!boards.length && (
                    <div className="archive-row">
                      Nenhum quadro cadastrado.
                    </div>
                  )}

                </section>

                <section className="kanban-board-controls">
                  <Link
                    to={`/app/projetos/${projectId}/quadros/${MOCK_BOARD.id}`}
                  >
                    Abrir quadro de demonstração
                  </Link>
                </section>

                <BoardAppearanceModal
                  isOpen={isCreateBoardOpen}
                  mode="create"
                  onClose={() => setIsCreateBoardOpen(false)}
                  onSave={handleCreateBoard}
                />
              </>
            )}

            {/* Gerenciamento dos participantes */}

            {activeTab === 'Membros' && (
              <ProjectMembersPanel
                key={project.id}
                project={project}
                members={members}
                source={source}
                loading={loading}
                error={error}
                onChange={setMembers}
                onRetry={() => void reload()}
              />
            )}

          </div>

        </section>
      )}

    </div>
  );
}

interface ProjectBoardViewProps {
  boardId: string;
  boards: ProjectBoard[];
  projectId: string;
  members: AssigneeOption[];
  onUpdateAppearance: (data: BoardAppearance) => Promise<void>;
}

function ProjectBoardView({
  boardId,
  boards,
  projectId,
  members,
  onUpdateAppearance,
}: ProjectBoardViewProps) {
  const navigate = useNavigate();

  const {
    loadBoard,
    loading,
    error,
    board,
    dataSource,
  } = useBoard();

  const [taskModal, setTaskModal] = useState<TaskModalState>(null);

  const closeTaskModal = useCallback(() => setTaskModal(null), []);

  useEffect(() => {
    void loadBoard(boardId);
  }, [boardId, loadBoard]);

  if (loading || (!board && !error)) {
    return <p role="status">Carregando quadro...</p>;
  }

  return (
    <div>

      {error && (
        <p role="alert" className="projects-error">
          {error}
        </p>
      )}

      {error && !board && (
        <button onClick={() => void loadBoard(boardId)}>
          Tentar novamente
        </button>
      )}

      {dataSource === 'mock' && (
        <p className="kanban-board-notice">
          Modo demonstração: dados simulados, sem persistência na API.
        </p>
      )}

      {board && (
        <Board
          onTaskClick={task =>
            setTaskModal({
              mode: 'view',
              taskId: task.id,
            })
          }
          onCreateTask={columnId =>
            setTaskModal({
              mode: 'create',
              columnId,
            })
          }
          boardOptions={boards}
          onBoardChange={id =>
            navigate(`/app/projetos/${projectId}/quadros/${id}`)
          }
          appearance={boards.find(item => item.id === boardId)}
          onUpdateAppearance={
            boardId !== MOCK_BOARD.id
              ? onUpdateAppearance
              : undefined
          }
        />
      )}

      <TaskModal
        state={taskModal}
        onClose={closeTaskModal}
        assigneeOptions={members}
      />

    </div>
  );
}
