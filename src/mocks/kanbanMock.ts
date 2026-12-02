import type { Board, BoardColumn } from '../types/board';
import type { Task, SubTask } from '../types/task';

// ---------------------------------------------------------------------------
// Dados fictícios para desenvolvimento e fallback quando a API está offline.
// Origem dos dados é sempre identificável pelo prefixo "mock-" nos IDs.
// ---------------------------------------------------------------------------

// ---- SubTasks (checklist) ------------------------------------------------

const checklistDesign: SubTask[] = [
  { id: 'mock-st-1', title: 'Criar wireframe mobile', completed: true },
  { id: 'mock-st-2', title: 'Validar paleta de cores', completed: true },
  { id: 'mock-st-3', title: 'Prototipar fluxo de login', completed: false },
];

const checklistApi: SubTask[] = [
  { id: 'mock-st-4', title: 'Mapear endpoints disponíveis', completed: true },
  { id: 'mock-st-5', title: 'Testar autenticação JWT', completed: false },
];

// ---- Tasks ---------------------------------------------------------------

export const MOCK_TASKS: Task[] = [
  // Coluna: A Fazer
  {
    id: 'mock-task-1',
    title: 'Configurar variáveis de ambiente',
    description: 'Criar .env com as URLs da API e variáveis de configuração.',
    columnId: 'mock-col-1',
    position: 0,
    priority: 'high',
    assignee: 'Mateus',
    dueDate: '2026-12-05T23:59:00',
    isArchived: false,
    checklist: [],
  },
  {
    id: 'mock-task-2',
    title: 'Definir paleta de cores do projeto',
    description: 'Escolher cores primárias e secundárias para o tema.',
    columnId: 'mock-col-1',
    position: 1,
    priority: 'medium',
    assignee: null,
    dueDate: null,
    isArchived: false,
    checklist: checklistDesign,
  },
  {
    id: 'mock-task-3',
    title: 'Criar página de erro 404',
    description: 'Página amigável para rotas não encontradas.',
    columnId: 'mock-col-1',
    position: 2,
    priority: 'low',
    assignee: 'Samuel',
    dueDate: '2026-12-10T23:59:00',
    isArchived: false,
    checklist: [],
  },

  // Coluna: Em Andamento
  {
    id: 'mock-task-4',
    title: 'Implementar serviço de autenticação',
    description: 'Integrar login, registro e refresh token com a API.',
    columnId: 'mock-col-2',
    position: 0,
    priority: 'high',
    assignee: 'Mateus',
    dueDate: '2026-12-03T23:59:00',
    isArchived: false,
    checklist: checklistApi,
  },
  {
    id: 'mock-task-5',
    title: 'Criar componente Sidebar',
    description: 'Menu lateral com links de navegação.',
    columnId: 'mock-col-2',
    position: 1,
    priority: 'medium',
    assignee: 'Neto',
    dueDate: null,
    isArchived: false,
    checklist: [],
  },

  // Coluna: Em Revisão
  {
    id: 'mock-task-6',
    title: 'Formulário de criação de projeto',
    description: 'Modal com validação de nome e confirmação.',
    columnId: 'mock-col-3',
    position: 0,
    priority: 'medium',
    assignee: 'Samuel',
    dueDate: '2026-12-01T23:59:00',
    isArchived: false,
    checklist: [],
  },
  {
    id: 'mock-task-7',
    title: 'Listagem de projetos',
    description: 'Página com cards dos projetos do usuário.',
    columnId: 'mock-col-3',
    position: 1,
    priority: 'low',
    assignee: 'Neto',
    dueDate: null,
    isArchived: false,
    checklist: [],
  },

  // Coluna: Concluído
  {
    id: 'mock-task-8',
    title: 'Setup do projeto com Vite',
    description: 'Inicializar repositório com React + TypeScript + Vite.',
    columnId: 'mock-col-4',
    position: 0,
    priority: 'high',
    assignee: 'Mateus',
    dueDate: null,
    isArchived: false,
    checklist: [],
  },
  {
    id: 'mock-task-9',
    title: 'Configurar React Router',
    description: 'Rotas públicas e protegidas com layout compartilhado.',
    columnId: 'mock-col-4',
    position: 1,
    priority: 'medium',
    assignee: 'Neto',
    dueDate: null,
    isArchived: false,
    checklist: [],
  },
];

// ---- Columns -------------------------------------------------------------

function tasksForColumn(columnId: string): Task[] {
  return MOCK_TASKS
    .filter((t) => t.columnId === columnId)
    .sort((a, b) => a.position - b.position);
}

export const MOCK_COLUMNS: BoardColumn[] = [
  {
    id: 'mock-col-1',
    name: 'A Fazer',
    boardId: 'mock-board-1',
    position: 0,
    isArchived: false,
    tasks: tasksForColumn('mock-col-1'),
  },
  {
    id: 'mock-col-2',
    name: 'Em Andamento',
    boardId: 'mock-board-1',
    position: 1,
    isArchived: false,
    tasks: tasksForColumn('mock-col-2'),
  },
  {
    id: 'mock-col-3',
    name: 'Em Revisão',
    boardId: 'mock-board-1',
    position: 2,
    isArchived: false,
    tasks: tasksForColumn('mock-col-3'),
  },
  {
    id: 'mock-col-4',
    name: 'Concluído',
    boardId: 'mock-board-1',
    position: 3,
    isArchived: false,
    tasks: tasksForColumn('mock-col-4'),
  },
];

// ---- Board ---------------------------------------------------------------

export const MOCK_BOARD: Board = {
  id: 'mock-board-1',
  name: 'Quadro Principal',
  colorHex: '#3B82F6',
  projectId: 'mock-project-1',
  isArchived: false,
  columns: MOCK_COLUMNS,
};
