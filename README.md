# XP Desk — Gerenciador de Projetos Kanban

Frontend do **XP Desk**, sistema de gerenciamento de projetos e quadros Kanban com identidade visual inspirada no Windows XP (**XP.css**), desenvolvido com React, TypeScript e Vite e integrado à API REST em Spring Boot com autenticação **JWT** e persistência em **PostgreSQL**.

## 1. Tecnologias

| Tecnologia | Uso |
| --- | --- |
| React 18 | Interface e componentes |
| TypeScript 5 | Tipagem estática e contratos entre módulos |
| Vite 5 | Servidor de desenvolvimento e build |
| React Router DOM 6 | Rotas públicas, protegidas e aninhadas |
| `@dnd-kit/core` + `@dnd-kit/sortable` | Movimentação e reordenação de cards por drag-and-drop |
| `xp.css` 0.2.6 | Base visual retrô inspirada no Windows XP |
| `react-icons` | Ícones de interface |

## 2. Pré-requisitos, Instalação e Execução

### Pré-requisitos

- **Node.js 18+** e **npm**
- Backend da API XP Desk em execução (por padrão em `http://localhost:8080`) com PostgreSQL ativo

### Variáveis de ambiente

Crie ou ajuste o arquivo `.env` na raiz do projeto:

```env
VITE_API_URL=http://localhost:8080
VITE_API_HOST=localhost:8080
```

> Em desenvolvimento, o backend já libera origens locais (`http://localhost:5173`, `http://localhost:3000`, `http://127.0.0.1:5173` e `http://127.0.0.1:3000`). Em outros endereços, configure `CORS_ALLOWED_ORIGINS` no backend.

### Executando o frontend

```bash
# 1. Instale as dependências
npm install

# 2. Inicie o servidor de desenvolvimento
npm run dev

# 3. Gere e valide o build de produção (typecheck + Vite)
npm run build
npm run preview
```

Por padrão, o Vite inicia em `http://localhost:5173`.

## 3. Autenticação JWT e Tratamento de Erros

- Todas as chamadas protegidas enviam `Authorization: Bearer <accessToken>` automaticamente via `src/services/api.ts` (o header legado `X-User-Id` não é utilizado).
- Os tokens e o resumo da sessão ficam armazenados em `localStorage` (`xpdesk-session`, `xpdesk-access-token`, `xpdesk-refresh-token`) por meio de `src/utils/storage.ts`.
- **Renovação automática de sessão:** ao receber `401 Unauthorized` (ou quando há apenas `refreshToken` salvo), o cliente executa uma única chamada compartilhada (`refreshOnce`) para `POST /api/v1/auth/refresh`. O `refreshToken` é de uso único e rotacionado a cada renovação.
- **Expiração de sessão:** caso o refresh falhe ou seja rejeitado, o armazenamento local é limpo e o evento `auth:expired` é disparado para que `AuthContext` encerre a sessão e o usuário seja redirecionado para `/login`.
- **Logout seguro:** `AuthContext.logout` revoga o token no backend via `POST /api/v1/auth/logout` (inclusive renovando previamente caso o `accessToken` já tenha expirado e ainda exista `refreshToken`).
- **Padronização de erros:** a classe `ApiError` (`src/services/api.ts`) extrai `message` e `fields` do formato padrão da API (`status`, `error`, `message`, `timestamp`, `fields`) e expõe helpers (`isApiUnavailableError`, `getErrorMessage`, `getFieldErrors`).
- **Fallback offline (dados simulados):** quando a API está indisponível (erro de rede, timeout de 5s ou HTTP `5xx`), `Dashboard`, `Projects`, `ProjectDetails`, `useProjectMembers` e `BoardContext` ativam o fallback com dados simulados (`src/mocks/kanbanMock.ts` e `src/services/projectService.ts`) e sinalizam o modo demonstração na tela. Erros de negócio ou permissão (`400`, `401`, `403`, `404`, `409`, `422`) não ativam fallback e exibem a mensagem da API.

## 4. Endpoints Utilizados

Base configurada em `VITE_API_URL` (prefixo `/api/v1`):

### Autenticação e Usuários (`userService.ts`)

| Método | Endpoint | Uso |
| --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Autentica usuário e retorna `accessToken`, `refreshToken` e dados básicos |
| `POST` | `/api/v1/auth/refresh` | Renova `accessToken` e rotaciona `refreshToken` de uso único |
| `POST` | `/api/v1/auth/logout` | Revoga `refreshToken` informado (ou todas as sessões do usuário) |
| `POST` | `/api/v1/users` | Cadastro de novo usuário |
| `GET` | `/api/v1/users/me` | Dados do usuário autenticado via JWT |
| `PATCH` | `/api/v1/users/me` | Atualização de `username` e `email` do perfil autenticado |
| `PATCH` | `/api/v1/users/me/password` | Alteração de senha (revoga refresh tokens anteriores) |
| `GET` | `/api/v1/users?query=...` | Busca paginada de usuários ativos para adicionar participantes |
| `PATCH` | `/api/v1/users/{userId}/active` | Reativação do próprio usuário |

### Projetos e Participantes (`projectService.ts`)

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/api/v1/projects` | Lista paginada de projetos ativos do usuário |
| `GET` | `/api/v1/projects/archived` | Lista paginada de projetos arquivados |
| `GET` | `/api/v1/projects/{id}` | Detalhes do projeto e papel (`role`) do usuário |
| `POST` | `/api/v1/projects` | Criação de projeto |
| `PUT` | `/api/v1/projects/{id}` | Atualização do nome do projeto |
| `PATCH` | `/api/v1/projects/{id}/archive` | Arquivamento em cascata (quadros, colunas e tarefas) |
| `PATCH` | `/api/v1/projects/{id}/restore` | Restauração de projeto arquivado |
| `DELETE` | `/api/v1/projects/{id}` | Exclusão do projeto |
| `GET` | `/api/v1/projects/{id}/members` | Listagem paginada de participantes |
| `POST` | `/api/v1/projects/{id}/members` | Adiciona participante (`userId`, `role`) |
| `PATCH` | `/api/v1/projects/{id}/members/{userId}` | Altera papel (`ADMIN`, `MEMBER`, `VIEWER`) |
| `DELETE` | `/api/v1/projects/{id}/members/{userId}` | Remove participante (bloqueado para o `OWNER`) |
| `PATCH` | `/api/v1/projects/{id}/transfer` | Transfere propriedade do projeto (`newOwnerId`) |

### Quadros e Colunas (`boardService.ts` e `columnService.ts`)

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/api/v1/boards/project/{projectId}` | Lista os quadros ativos do projeto |
| `GET` | `/api/v1/boards/{boardId}` | Carrega quadro completo com colunas, tarefas e subtarefas ordenadas |
| `POST` | `/api/v1/boards` | Cria novo quadro |
| `PATCH` | `/api/v1/boards/{id}` | Atualiza nome/cor do quadro |
| `PATCH` | `/api/v1/boards/{boardId}/archive` | Arquiva quadro em cascata |
| `POST` | `/api/v1/boards/{id}/duplicate` | Duplica quadro |
| `DELETE` | `/api/v1/boards/{id}` | Exclui quadro |
| `GET` | `/api/v1/task-groups/board/{boardId}` | Lista colunas de um quadro |
| `POST` | `/api/v1/task-groups` | Cria coluna (`name`, `position`, `boardId`) |
| `PATCH` | `/api/v1/task-groups/{taskGroupId}/rename` | Renomeia coluna |
| `PATCH` | `/api/v1/task-groups/{taskGroupId}/move` | Reordena coluna no quadro (`boardId`, `newPosition`) |
| `PATCH` | `/api/v1/task-groups/{taskGroupId}/archive` | Arquiva coluna |
| `DELETE` | `/api/v1/task-groups/{taskGroupId}` | Exclui coluna e seus cards em cascata |

### Cards e Subtarefas (`taskService.ts` e `subtaskService.ts`)

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/api/v1/tasks?taskGroupId={taskGroupId}` | Lista cards de uma coluna |
| `GET` | `/api/v1/tasks/{id}` | Carrega card específico |
| `POST` | `/api/v1/tasks` | Cria card (`creatorId` preenchido pelo JWT no backend) |
| `PUT` | `/api/v1/tasks/{id}` | Atualiza título, descrição, prioridade, `assigneeId` e `dueDate` |
| `PATCH` | `/api/v1/tasks/{id}/move` | Move/reordena card transacionalmente (`taskGroupId`, `newPosition`) |
| `PATCH` | `/api/v1/tasks/{id}/archived` | Arquiva card |
| `PATCH` | `/api/v1/tasks/{id}/activate` | Restaura card arquivado |
| `GET` | `/api/v1/subtasks/task/{taskId}` | Lista subtarefas do card |
| `POST` | `/api/v1/subtasks` | Cria subtarefa e retorna UUID |
| `PATCH` | `/api/v1/subtasks/{subtaskId}/description` | Atualiza descrição da subtarefa |
| `PATCH` | `/api/v1/subtasks/{subtaskId}/completion` | Define conclusão (`completed`) |
| `PATCH` | `/api/v1/subtasks/{subtaskId}/toggle` | Alterna conclusão da subtarefa |
| `DELETE` | `/api/v1/subtasks/{subtaskId}` | Exclui subtarefa |
| `POST` | `/api/v1/subtasks/conversion` | Converte subtarefa em tarefa independente |

## 5. Estrutura de Pastas (Camada de Integração e UI)

```text
src/
├── components/
│   ├── dashboard/         # Painéis e ícones do Dashboard
│   ├── kanban/            # Board, Column, ColumnHeader, ColumnFormModal, TaskCard, TaskModal, Checklist
│   ├── layout/            # AuthFrame, Brand, Header, Sidebar, MainLayout
│   ├── profile/           # Painel e ícones de perfil
│   └── ui/                # Button, Input, Modal, Banners, LoadingSpinner
├── contexts/
│   ├── AuthContext.tsx    # Sessão JWT, login, cadastro, logout, perfil e senha
│   └── BoardContext.tsx   # Estado do quadro, colunas, cards, drag-and-drop e subtarefas
├── hooks/
│   ├── useAsync.ts
│   ├── useAuth.ts
│   ├── useBoard.ts
│   ├── useDashboard.ts
│   ├── useProjectDetails.ts
│   ├── useProjectMembers.ts
│   ├── useProjects.ts
│   ├── useSubtasks.ts
│   ├── useTasks.ts
│   └── useUserSearch.ts
├── mocks/
│   └── kanbanMock.ts      # Dados simulados usados como fallback offline
├── pages/
│   ├── Dashboard.tsx
│   ├── Login.tsx
│   ├── NotFoundPage.tsx
│   ├── Profile.tsx
│   ├── ProjectDetails.tsx
│   ├── Projects.tsx
│   └── Register.tsx
├── services/
│   ├── api.ts             # Cliente HTTP, refresh JWT, tratamento de 401 e ApiError
│   ├── boardService.ts
│   ├── columnService.ts
│   ├── projectService.ts
│   ├── subtaskService.ts
│   ├── taskService.ts
│   └── userService.ts
├── types/
│   ├── board.ts
│   ├── project.ts
│   ├── task.ts
│   └── user.ts
└── utils/
    ├── relativeTime.ts
    └── storage.ts
```

## 6. Limitações e Pontos de Atenção na Integração

1. **Limpeza de `assigneeId` e `dueDate` no `PUT /api/v1/tasks/{id}`:** no backend atual (`Task.update`), valores `null` enviados para `assigneeId` e `dueDate` são ignorados e mantêm os valores anteriores no banco. Por esse motivo, após remover o responsável ou o prazo em um card já salvo, o backend ainda retorna o valor antigo até que haja suporte explícito no contrato para limpeza de campos opcionais.
2. **Exclusão de cards:** a API não possui `DELETE /api/v1/tasks/{id}`. A remoção visual de cards é feita via arquivamento (`PATCH /api/v1/tasks/{id}/archived`).
3. **Permissões por papel (`ProjectRole`):**
   - Participantes com papel `VIEWER` têm acesso somente leitura e recebem `403 Forbidden` ao tentar criar, editar, mover ou arquivar quadros, colunas, cards ou subtarefas.
   - Operações administrativas do projeto (editar/arquivar/restaurar projeto, adicionar/remover membros ou alterar papéis) exigem `OWNER` ou `ADMIN`.
4. **Validação de responsável (`assigneeId`):** a API valida que o `assigneeId` informado seja um participante ativo do projeto; caso contrário retorna `422 Unprocessable Entity`. Além disso, todos os IDs são **UUIDs** — o `username` é usado apenas para exibição na interface.
5. **Listagem de membros após transferência de propriedade:** `PATCH /api/v1/projects/{id}/transfer` atualiza `owner_id` na tabela `projects` e define o papel do novo dono em `project_members` como `ADMIN`, enquanto `GET /api/v1/projects/{id}` calcula `role` como `OWNER` a partir de `owner_id`. Ao listar membros (`GET /api/v1/projects/{id}/members`), o papel retornado reflete `project_members.role`.
6. **Arquivamento de card e posições na coluna:** `PATCH /api/v1/tasks/{id}/archived` marca `isArchived = true` sem reindexar as posições dos cards restantes na coluna; o frontend filtra cards arquivados e aplica movimentação otimista, recarregando o quadro automaticamente caso haja divergência ou erro no servidor.
7. **Token de refresh de uso único:** após `POST /api/v1/auth/refresh` ou `PATCH /api/v1/users/me/password`, os refresh tokens anteriores são revogados. Em `changePassword`, o frontend limpa o `refreshToken` local, exigindo novo login apenas quando o `accessToken` atual expirar.
8. **Fallback offline:** alterações realizadas enquanto a API está offline (`source === 'mock'`) ficam apenas em memória na sessão atual do navegador e não são sincronizadas automaticamente quando o backend volta a ficar disponível.
