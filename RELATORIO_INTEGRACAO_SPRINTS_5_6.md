# Guia de Integração para a Equipe — Sprints 5 e 6

> **Responsável pela camada de integração:** Mateus (Membro 1)  
> **Escopo coberto:** `src/types/*`, `src/services/*`, `src/contexts/*`, `src/hooks/*` e [README.md](./README.md)

Este relatório resume tudo o que já está implementado e validado na camada de integração com o backend (JWT, persistência no PostgreSQL e fallback offline) para que **Neto**, **Samuel** e **Davyson** possam implementar e conectar seus componentes sem precisar mexer em `services/`, `hooks/`, `contexts/` ou `types/`.

---

## 1. O que já está pronto e funcionando

1. **Autenticação JWT completa ([api.ts](./src/services/api.ts), [userService.ts](./src/services/userService.ts), [AuthContext.tsx](./src/contexts/AuthContext.tsx)):**
   - Todas as rotas protegidas enviam `Authorization: Bearer <accessToken>` automaticamente.
   - Renovação automática em respostas `401` via `POST /api/v1/auth/refresh` (com `refreshOnce` para evitar múltiplas chamadas simultâneas).
   - Se a sessão expirar definitivamente, o armazenamento local é limpo e o evento `auth:expired` desconecta o usuário e redireciona para `/login`.
   - Logout (`POST /api/v1/auth/logout`) revoga o token no backend.
2. **Persistência real dos recursos na API:**
   - **Usuários:** perfil (`/api/v1/users/me`), troca de senha (`/api/v1/users/me/password`) e busca de usuários ativos (`GET /api/v1/users?query=...`).
   - **Projetos e Participantes:** CRUD, arquivar/restaurar, listar/adicionar/alterar papel/remover membros e transferir propriedade.
   - **Quadros e Colunas:** listar, carregar quadro completo (`GET /api/v1/boards/{boardId}`), criar, editar, arquivar, duplicar, excluir, renomear e mover colunas.
   - **Cards e Subtarefas:** criar, atualizar, mover/reordenar transacionalmente (`PATCH /api/v1/tasks/{id}/move`), arquivar/reativar e CRUD completo de subtarefas + `toggle` + conversão em tarefa.
3. **Fallback offline automático:**
   - Quando a API está fora do ar (erro de rede, timeout de 5s ou HTTP `5xx`), `Dashboard`, `Projects`, `ProjectDetails`, `useProjectMembers` e `BoardContext` alternam para dados simulados (`source === 'mock'` / `dataSource === 'mock'`).
   - Erros de validação ou permissão (`400`, `401`, `403`, `404`, `409`, `422`) **não** ativam o mock — eles chegam para o componente exibir ao usuário.

---

## 2. Tratamento padronizado de erros nos componentes

Sempre que você chamar uma ação de serviço/hook que pode falhar (ex.: salvar formulário, adicionar membro, criar subtarefa), capture o erro com os helpers de [api.ts](./src/services/api.ts):

```ts
import { getErrorMessage, getFieldErrors, isApiError } from '../../services/api';

try {
  await algumaAcao();
} catch (err) {
  const mensagem = getErrorMessage(err, 'Não foi possível concluir a operação.');
  const errosPorCampo = getFieldErrors(err); // ex.: { email: 'Informe um e-mail válido' }

  if (isApiError(err) && err.isForbidden) {
    // 403 — Ex.: usuário com papel VIEWER tentando editar
  }
}
```

Atalhos disponíveis em `ApiError`:
- `err.status`: código HTTP (`0` em falha de conexão/timeout)
- `err.fields`: mapa `Record<string, string>` retornado pela API em validações `400`
- `err.isNetworkError`, `err.isUnauthorized` (`401`), `err.isForbidden` (`403`), `err.isNotFound` (`404`), `err.isConflict` (`409`), `err.isUnprocessable` (`422`), `err.isServerError` (`5xx`)

---

## 3. Guia para o Neto (Membro 2) — Participantes do Projeto e Páginas

**Seus arquivos:**
- `components/project/ProjectMembersPanel.tsx`, `MemberCard.tsx`, `AddMemberModal.tsx`, `EditMemberModal.tsx` (+ CSS)
- `pages/Dashboard.tsx`, `pages/Projects.tsx`, `pages/ProjectDetails.tsx`

### Tipos disponíveis ([project.ts](./src/types/project.ts) e [user.ts](./src/types/user.ts))

```ts
import type {
  Project,
  ProjectMember,
  ProjectRole,          // 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER'
  AssignableProjectRole, // 'ADMIN' | 'MEMBER' | 'VIEWER'
  AddProjectMemberInput,
} from '../../types/project';
import type { UserSummary } from '../../types/user';
```

### Hooks prontos para você usar

#### a) `useProjectMembers(projectId)` — [useProjectMembers.ts](./src/hooks/useProjectMembers.ts)

Gerencia toda a lista de participantes do projeto com estado de carregamento, erro, bloqueio durante mutações e fallback offline:

```ts
const {
  members,           // ProjectMember[] (já normalizado com id, userId, username, email, role, joinedAt)
  source,            // 'api' | 'mock'
  loading,           // boolean (carregamento inicial/reload)
  busy,              // boolean (durante add/edit/remove/transfer)
  error,             // string
  reload,            // () => Promise<void>
  addMember,         // (input: AddProjectMemberInput, profile?: { username: string; email: string }) => Promise<void>
  updateMemberRole,  // (userId: string, role: AssignableProjectRole) => Promise<void>
  removeMember,      // (userId: string) => Promise<void>
  transferOwnership, // (newOwnerId: string) => Promise<void>
} = useProjectMembers(projectId);
```

> **Dica:** Ao chamar `addMember({ userId: user.id, role }, { username: user.username, email: user.email })`, o segundo argumento (`profile`) permite exibir o novo membro imediatamente caso o projeto esteja em modo offline (`mock`). No modo API, o hook recarrega a lista do backend automaticamente.

#### b) `useUserSearch(options)` — [useUserSearch.ts](./src/hooks/useUserSearch.ts)

Para o `AddMemberModal.tsx`, já faz debounce de busca em `GET /api/v1/users?query=...`, cancela requisições antigas com `AbortController` e filtra usuários que já estão no projeto:

```ts
const {
  query,     // string
  setQuery,  // (q: string) => void
  users,     // UserSummary[] já filtrando excludeUserIds
  loading,   // boolean
  error,     // string
  search,    // (term: string) => Promise<void>
  clear,     // () => void
} = useUserSearch({
  debounceMs: 300,
  excludeUserIds: members.map((m) => m.userId),
});
```

#### c) Permissões e Detalhes do Projeto

- Use `canEdit(project, user?.id)` e `isOwner(project, user?.id)` de [projectService.ts](./src/services/projectService.ts) para mostrar/ocultar botões administrativos (adicionar/remover participante, alterar papel, editar/arquivar projeto).
- Em `ProjectDetails.tsx`, o hook [useProjectDetails.ts](./src/hooks/useProjectDetails.ts) já carrega `project`, `boards`, `members` e expõe `createBoard`, `updateBoard`, `archiveBoard`, `duplicateBoard`, `deleteBoard` e `setMembers` (ou você pode usar `useProjectMembers(projectId)` dentro do `ProjectMembersPanel` e passar um callback `onMembersChange` se quiser atualizar a aba "Geral" e o `BoardProvider` sem recarregar a página).
- **Regra importante do backend:**
  - Não é permitido remover o `OWNER` do projeto (o backend retorna erro; desabilite a opção de remover quando `member.role === 'OWNER'`).
  - Somente `OWNER` e `ADMIN` podem adicionar/remover membros ou alterar papéis.
  - `MEMBER` e `VIEWER` não conseguem alterar participantes (recebem `403`).

---

## 4. Guia para o Samuel (Membro 3) — Checklist, Subtarefas e Colunas

**Seus arquivos:**
- `components/kanban/Checklist.tsx`, `SubtaskItem.tsx`, `SubtaskForm.tsx` (+ CSS)
- `components/kanban/Column.tsx`, `ColumnHeader.tsx`

### Tipos disponíveis ([task.ts](./src/types/task.ts) e [board.ts](./src/types/board.ts))

```ts
import type {
  SubTask,
  Subtask, // alias idêntico a SubTask
  ConvertSubtaskToTaskInput,
} from '../../types/task';
import type { BoardColumn, Column } from '../../types/board';
```

### Hooks prontos para você usar

#### a) `useSubtasks(taskId)` — [useSubtasks.ts](./src/hooks/useSubtasks.ts)

Este hook foi feito pensando nos seus componentes (`Checklist`, `SubtaskItem`, `SubtaskForm`):
- Quando usado **dentro de `<BoardProvider>`**, ele lê e atualiza diretamente o estado do `BoardContext`. Ou seja: ao adicionar, editar, marcar ou excluir uma subtarefa, **o contador de checklist no `TaskCard` é atualizado automaticamente na mesma hora**, sem precisar recarregar o quadro.
- Quando usado fora do `BoardProvider`, ele faz fallback automático para chamadas diretas ao [subtaskService.ts](./src/services/subtaskService.ts).

```ts
const {
  subtasks,          // SubTask[] ordenadas por position
  progress,          // { done: number; total: number; percent: number }
  loading,           // boolean
  busy,              // boolean
  error,             // string
  reload,            // () => Promise<void>
  addSubtask,        // (description: string) => Promise<void>
  updateDescription, // (subtaskId: string, description: string) => Promise<void>
  toggleSubtask,     // (subtaskId: string) => Promise<void>
  setCompleted,      // (subtaskId: string, completed: boolean) => Promise<void>
  removeSubtask,     // (subtaskId: string) => Promise<void>
  convertToTask,     // (input: ConvertSubtaskToTaskInput) => Promise<void>
} = useSubtasks(taskId);
```

> **Atenção sobre criação vs edição de card:**
> - **Ao criar um novo card** no `TaskModal` (`mode === 'create'`), ainda não existe `taskId` no banco! Nesse momento, o `Checklist` deve continuar funcionando em modo controlado (`items` + `onChange`, gerando IDs temporários `local-st-...` como já faz hoje) para que o `BoardContext.addTask` crie o card e depois sincronize as subtarefas na API.
> - **Quando o card já existe** (`mode === 'view'` ou `mode === 'edit'` com `taskId` real), você pode usar `useSubtasks(taskId)` diretamente para persistência imediata a cada ação (adicionar, editar texto, concluir/reabrir, excluir) **ou** manter o modo controlado + `saveTaskChecklist`. Se usar `useSubtasks(taskId)` no modo `view`, lembre-se de alinhar com o Davyson para que o `TaskModal` não sobrescreva o `draftChecklist` antigo por cima.

#### b) Operações de Colunas (`useBoard()` — [useBoard.ts](./src/hooks/useBoard.ts))

```ts
const {
  columns,
  addColumn,     // ({ name, boardId, position? }) => Promise<void>
  renameColumn,  // (id, name) => Promise<void>
  archiveColumn, // (id) => Promise<void>
  deleteColumn,  // (id) => Promise<void>
  moveColumn,    // (id, newPosition) => Promise<void>
} = useBoard();
```

---

## 5. Guia para o Davyson (Membro 4) — Responsável, Cards e Quadro

**Seus arquivos:**
- `components/kanban/TaskModal.tsx`, `TaskCard.tsx`, `AssigneeSelect.tsx`, `Board.tsx` (+ CSS)

### Tipos e Props disponíveis

```ts
import type {
  Task,
  TaskPriority, // 'low' | 'medium' | 'high'
  AssigneeOption, // { id: string; username: string; email?: string; role?: ProjectRole }
  CreateTaskInput,
  UpdateTaskInput,
} from '../../types/task';
```

O componente `ProjectDetails` já repassa os participantes ativos do projeto como `assigneeOptions: AssigneeOption[]` para o `<TaskModal>` e também para o `<BoardProvider members={memberOptions}>`.

### Hooks disponíveis ([useTasks.ts](./src/hooks/useTasks.ts) e [useBoard.ts](./src/hooks/useBoard.ts))

```ts
const {
  allTasks,
  getTasksByColumn,
  getTaskById,
  addTask,           // (columnId, data: CreateTaskInput) => Promise<Task>
  updateTask,        // (id, data: UpdateTaskInput) => Promise<Task>
  saveTaskChecklist, // (id, checklist) => Promise<SubTask[]>
  archiveTask,       // (id) => Promise<void>
  restoreTask,       // (id) => Promise<void>
  moveTask,          // (taskId, fromColumnId, toColumnId, newPosition) => Promise<void>
  reorderTask,       // (columnId, taskId, newPosition) => Promise<void>
} = useTasks();
```

### Pontos de atenção importantes na integração de cards

1. **`assigneeId` exige UUID de membro ativo do projeto:**
   - Sempre envie o `id` (UUID) do `AssigneeOption` no campo `assigneeId`, nunca o `username`.
   - O `BoardContext` resolve automaticamente o `assignee` (nome exibido no `TaskCard`) a partir de `members` usando `assigneeId`.
   - Se for enviado um UUID que não pertence ao projeto, o backend responde `422 Unprocessable Entity`.
2. **Formato de `dueDate`:**
   - Envie em ISO-8601 sem sufixo de exibição (ex.: `2026-12-10T23:59:00`).
3. **Limitação conhecida no `PUT /api/v1/tasks/{id}` (remover responsável ou prazo):**
   - No backend atual (`Task.update`), valores `null` em `assigneeId` e `dueDate` são ignorados e mantêm o valor anterior salvo no banco.
   - O `BoardContext.updateTask` sempre usa a resposta retornada pela API como fonte da verdade, evitando mostrar um estado falso no frontend.
4. **Arquivamento vs Exclusão:**
   - A API não possui endpoint `DELETE /api/v1/tasks/{id}`; a remoção de cards deve continuar usando `archiveTask(task.id)` (`PATCH /api/v1/tasks/{id}/archived`).
5. **Bug já corrigido em [TaskModal.tsx](./src/components/kanban/TaskModal.tsx):**
   - Ao salvar no modo `edit`, o `TaskModal` agora usa o `Task` retornado por `updateTask(...)` (com os UUIDs reais criados no backend para novas subtarefas) em vez de manter IDs temporários `local-st-*`.

---

## 6. Regras de Ouro para Evitar Conflitos no Git

1. **Não editem diretamente** `src/services/*`, `src/contexts/*`, `src/hooks/*` ou `src/types/*` sem alinhar antes com o Mateus.
2. Caso algum componente precise de um novo campo, filtro ou callback nos hooks/serviços, avisem para que seja adicionado de forma centralizada mantendo compatibilidade com os demais membros.
3. Antes de abrir PR / fazer merge na branch de integração, rodem localmente:
   ```bash
   npm run build
   ```
   para garantir que a checagem de tipos (`tsc -b`) e o bundle (`vite build`) passem sem erros.
