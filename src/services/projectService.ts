import { MOCK_BOARD } from '../mocks/kanbanMock';
import { apiRequest, isApiUnavailableError, request } from './api';
import type {
  AddProjectMemberInput,
  Project,
  ProjectBoard,
  ProjectColor,
  ProjectMember,
  ProjectRole,
  ProjectSummary,
} from '../types/project';

function projectRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, options);
}

const base = '/api/v1/projects';

async function allPages<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const result: T[] = [];
  for (let page = 0; ; page++) {
    const separator = path.includes('?') ? '&' : '?';
    const items = await projectRequest<T[]>(`${path}${separator}page=${page}&size=100`, { signal });
    result.push(...items);
    if (items.length < 100) {
      return result;
    }
  }
}

export function listProjects(signal?: AbortSignal) {
  return allPages<Project>(base, signal);
}

export async function getProjectById(id: string, signal?: AbortSignal): Promise<Project> {
  const data = await projectRequest<Omit<Project, 'id'> & {
    id?: string;
    projectId?: string;
  }>(`${base}/${encodeURIComponent(id)}`, { signal });
  const resolvedId = data.projectId ?? data.id ?? id;
  return {
    ...data,
    id: resolvedId,
    role: normalizeRole(data.role),
  };
}

export async function listArchivedProjects(signal?: AbortSignal): Promise<Project[]> {
  const items = await allPages<{
    id: string;
    name: string;
    archivedAt: string;
  }>(`${base}/archived`, signal);

  return Promise.all(
    items.map(async (item) => {
      try {
        const detail = await getProjectById(item.id, signal);
        return { ...detail, ...item };
      } catch {
        return {
          id: item.id,
          name: item.name,
          ownerId: '',
          createdAt: item.archivedAt,
          archivedAt: item.archivedAt,
        };
      }
    }),
  );
}

export async function listBoards(id: string, signal?: AbortSignal): Promise<ProjectBoard[]> {
  const data = await projectRequest<{
    boards?: ProjectBoard[];
  } | ProjectBoard[]>(`/api/v1/boards/project/${encodeURIComponent(id)}`, { signal });

  const items = Array.isArray(data) ? data : (data?.boards ?? []);
  return items.map((board) => ({
    id: String(board.id),
    name: board.name,
    colorHex: board.colorHex ?? '#ebecf0',
    isArchived: Boolean(board.isArchived),
  }));
}

export async function listMembers(id: string, signal?: AbortSignal): Promise<ProjectMember[]> {
  const rawMembers = await allPages<unknown>(`${base}/${encodeURIComponent(id)}/members`, signal);
  return rawMembers
    .map((member) => normalizeMember(member, ''))
    .filter((member): member is ProjectMember => member !== null);
}

export function createProject(name: string) {
  return projectRequest<{ id: string }>(base, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function updateProject(id: string, name: string) {
  return projectRequest<{ projectId?: string; id?: string }>(
    `${base}/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify({ name }),
    },
  );
}

export function deleteProject(id: string) {
  return projectRequest<{ id?: string }>(`${base}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function archiveProject(id: string) {
  return projectRequest<{ id?: string; archivedAt?: string }>(
    `${base}/${encodeURIComponent(id)}/archive`,
    { method: 'PATCH' },
  );
}

export function restoreProject(projectId: string): Promise<unknown> {
  return projectRequest(`${base}/${encodeURIComponent(projectId)}/restore`, {
    method: 'PATCH',
  });
}

export function addMember(
  projectId: string,
  input: AddProjectMemberInput,
): Promise<{ projectId: string; userId: string }> {
  return projectRequest<{ projectId: string; userId: string }>(
    `${base}/${encodeURIComponent(projectId)}/members`,
    {
      method: 'POST',
      body: JSON.stringify({
        userId: input.userId,
        role: input.role,
      }),
    },
  );
}

export function updateMemberRole(
  projectId: string,
  userId: string,
  role: ProjectRole,
): Promise<{ projectId: string; userId: string }> {
  return projectRequest<{ projectId: string; userId: string }>(
    `${base}/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    },
  );
}

export function removeMember(
  projectId: string,
  userId: string,
): Promise<{ projectId: string; userId: string }> {
  return projectRequest<{ projectId: string; userId: string }>(
    `${base}/${encodeURIComponent(projectId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function transferOwnership(
  projectId: string,
  newOwnerId: string,
): Promise<{ projectId: string; newOwnerId: string }> {
  return projectRequest<{ projectId: string; newOwnerId: string }>(
    `${base}/${encodeURIComponent(projectId)}/transfer`,
    {
      method: 'PATCH',
      body: JSON.stringify({ newOwnerId }),
    },
  );
}

export function canEdit(project: Pick<Project, 'ownerId' | 'role'>, userId?: string): boolean {
  return (
    Boolean(userId && project.ownerId === userId) ||
    project.role === 'OWNER' ||
    project.role === 'ADMIN'
  );
}

export function isOwner(project: Pick<Project, 'ownerId' | 'role'>, userId?: string): boolean {
  return Boolean(userId && project.ownerId === userId) || project.role === 'OWNER';
}

export type DataSource = 'api' | 'mock';

export interface ProjectSummaryResult {
  projects: ProjectSummary[];
  source: DataSource;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

function createMockMember(
  id: string,
  username: string,
  role: ProjectRole,
  email = '',
): ProjectMember {
  return {
    id,
    userId: id,
    username,
    email: email || `${username.toLowerCase().replace(/\s+/g, '.')}@xpdesk.local`,
    joinedAt: new Date().toISOString(),
    role,
  };
}

function mockTeam(
  currentUserId: string,
  currentUsername: string,
): ProjectMember[] {
  return [
    createMockMember(currentUserId, currentUsername, 'OWNER'),
    createMockMember('mock-ana', 'Ana Beatriz Lima', 'ADMIN'),
    createMockMember('mock-carlos', 'Carlos Eduardo Souza', 'MEMBER'),
    createMockMember('mock-julia', 'Júlia Martins', 'VIEWER'),
  ];
}

const MOCK_PROJECT_IDS = new Set([
  'site-institucional',
  'app-entregas',
  'planejamento-semestre',
  'blog-equipe',
  'pesquisa-usuarios',
  'eventos-2026',
  'campanha-matricula',
  'prototipo-aplicativo',
]);

export function isMockProjectId(projectId: string): boolean {
  return projectId.startsWith('mock-') || MOCK_PROJECT_IDS.has(projectId);
}

export function buildMockProjectSummaries(userId: string, username: string): ProjectSummary[] {
  const team = mockTeam(userId, username);
  const asMember = (owner: ProjectMember): ProjectMember[] => [
    owner,
    createMockMember(userId, username, 'MEMBER'),
  ];
  const ana = team[1];
  const carlos = team[2];

  return [
    { id: 'site-institucional', name: 'Site institucional', description: '', role: 'OWNER', archived: false, updatedAt: daysAgo(2), color: 'blue', members: team },
    { id: 'app-entregas', name: 'App de entregas', description: '', role: 'OWNER', archived: false, updatedAt: daysAgo(5), color: 'green', members: team.slice(0, 3) },
    { id: 'planejamento-semestre', name: 'Planejamento do semestre', description: '', role: 'MEMBER', archived: false, updatedAt: daysAgo(7), color: 'yellow', members: asMember({ ...ana, role: 'OWNER' }) },
    { id: 'blog-equipe', name: 'Blog da equipe', description: '', role: 'OWNER', archived: false, updatedAt: daysAgo(12), color: 'blue', members: team.slice(0, 2) },
    { id: 'pesquisa-usuarios', name: 'Pesquisa com usuários', description: '', role: 'OWNER', archived: false, updatedAt: daysAgo(16), color: 'green', members: team.slice(0, 2) },
    { id: 'eventos-2026', name: 'Eventos 2026', description: '', role: 'MEMBER', archived: false, updatedAt: daysAgo(20), color: 'yellow', members: asMember({ ...carlos, role: 'OWNER' }) },
    { id: 'campanha-matricula', name: 'Campanha de matrícula', description: '', role: 'OWNER', archived: true, updatedAt: daysAgo(21), archivedAt: daysAgo(21), color: 'gray', members: team.slice(0, 2) },
    { id: 'prototipo-aplicativo', name: 'Protótipo do aplicativo', description: '', role: 'OWNER', archived: true, updatedAt: daysAgo(32), archivedAt: daysAgo(32), color: 'gray', members: team.slice(0, 3) },
  ];
}

export function buildMockProjects(userId: string, username: string): {
  active: Project[];
  archived: Project[];
} {
  const summaries = buildMockProjectSummaries(userId, username);
  const active: Project[] = [];
  const archived: Project[] = [];

  for (const summary of summaries) {
    const owner = summary.members.find((m) => m.role === 'OWNER');
    const project: Project = {
      id: summary.id,
      name: summary.name,
      ownerId: owner?.userId ?? userId,
      createdAt: summary.updatedAt,
      role: summary.role,
      archivedAt: summary.archivedAt ?? null,
      boardCount: 1,
      memberCount: summary.members.length,
    };

    if (summary.archived) {
      archived.push(project);
    } else {
      active.push(project);
    }
  }

  return { active, archived };
}

export function getMockProjectById(
  projectId: string,
  userId: string,
  username: string,
): Project | null {
  const { active, archived } = buildMockProjects(userId, username);
  return [...active, ...archived].find((p) => p.id === projectId) ?? null;
}

export function getMockProjectMembers(
  projectId: string,
  userId: string,
  username: string,
): ProjectMember[] {
  const summary = buildMockProjectSummaries(userId, username).find((p) => p.id === projectId);
  return summary?.members ?? mockTeam(userId, username);
}

export function getMockProjectBoards(): ProjectBoard[] {
  return [
    {
      id: MOCK_BOARD.id,
      name: MOCK_BOARD.name,
      colorHex: MOCK_BOARD.colorHex,
      isArchived: MOCK_BOARD.isArchived,
    },
  ];
}

type RawRecord = Record<string, unknown>;

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;
}

function unwrapList(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (isRecord(payload)) {
    for (const key of ['data', 'content', 'items', 'projects']) {
      if (Array.isArray(payload[key])) return payload[key] as unknown[];
    }
  }
  throw new Error('Formato inesperado na lista de projetos.');
}

function normalizeRole(value: unknown): ProjectRole | undefined {
  const role = asString(value).trim().toUpperCase();

  if (
    role === 'OWNER' ||
    role === 'PROPRIETARIO' ||
    role === 'PROPRIETÁRIO'
  ) {
    return 'OWNER';
  }

  if (role === 'MEMBER' || role === 'MEMBRO') {
    return 'MEMBER';
  }

  if (role === 'ADMIN' || role === 'ADMINISTRATOR') {
    return 'ADMIN';
  }
  if (role === 'VIEWER' || role === 'VISUALIZADOR' || role === 'VISITANTE') {
    return 'VIEWER';
  }

  return undefined;
}

function normalizeMember(
  raw: unknown,
  ownerId: string,
): ProjectMember | null {
  if (typeof raw === 'string') {
    return createMockMember(
      raw,
      raw,
      raw === ownerId ? 'OWNER' : 'MEMBER',
    );
  }

  if (!isRecord(raw)) return null;

  const user = isRecord(raw.user) ? raw.user : raw;

  const userId = asString(raw.userId ?? user.id ?? raw.id);
  const id = asString(raw.id ?? userId);

  if (!id || !userId) return null;

  const username = asString(
    user.username ?? user.name ?? raw.username ?? user.email,
    userId,
  );

  const email = asString(user.email ?? raw.email);

  const joinedAt = asString(
    raw.joinedAt ?? raw.createdAt ?? raw.addedAt,
    daysAgo(0),
  );

  const role =
    normalizeRole(raw.role) ??
    (ownerId && (userId === ownerId || id === ownerId) ? 'OWNER' : 'MEMBER');

  return {
    id,
    userId,
    username,
    email,
    joinedAt,
    role,
  };
}

const COLORS: ProjectColor[] = ['blue', 'green', 'yellow'];

function normalizeProject(raw: unknown, index: number, userId: string): ProjectSummary | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id ?? raw.projectId);
  if (!id) return null;

  const ownerId = asString(raw.ownerId ?? (isRecord(raw.owner) ? raw.owner.id : undefined));
  const status = asString(raw.status).toLowerCase();
  const archived =
    raw.archived === true ||
    Boolean(raw.archivedAt) ||
    status === 'archived' ||
    status === 'arquivado';

  const role =
    normalizeRole(raw.role) ??
    (ownerId && ownerId === userId ? 'OWNER' : 'MEMBER');

  const members = Array.isArray(raw.members)
    ? raw.members
        .map((member) => normalizeMember(member, ownerId))
        .filter((m): m is ProjectMember => m !== null)
    : [];

  return {
    id,
    name: asString(raw.name ?? raw.title, 'Projeto sem nome'),
    description: asString(raw.description),
    role,
    archived,
    updatedAt: asString(raw.updatedAt ?? raw.lastAccessedAt ?? raw.createdAt ?? raw.archivedAt, new Date().toISOString()),
    archivedAt: archived ? asString(raw.archivedAt ?? raw.updatedAt) || undefined : undefined,
    color: archived ? 'gray' : COLORS[index % COLORS.length],
    members,
  };
}

export async function fetchProjectSummaries(
  userId: string,
  username: string,
  signal?: AbortSignal,
): Promise<ProjectSummaryResult> {
  try {
    const [activePayload, archivedPayload] = await Promise.all([
      apiRequest<unknown>('/projects?page=0&size=100', { signal }),
      apiRequest<unknown>('/projects/archived?page=0&size=100', { signal }).catch((err) => {
        if (isApiUnavailableError(err)) throw err;
        return [] as unknown[];
      }),
    ]);

    const activeProjects = unwrapList(activePayload)
      .map((raw, index) => normalizeProject(raw, index, userId))
      .filter((project): project is ProjectSummary => project !== null);

    const archivedRaw = unwrapList(archivedPayload);
    const archivedEnriched = await Promise.all(
      archivedRaw.map(async (raw, index): Promise<ProjectSummary | null> => {
        const baseSummary = normalizeProject(raw, index, userId);
        if (!baseSummary) return null;
        try {
          const detail = await getProjectById(baseSummary.id, signal);
          return {
            ...baseSummary,
            archived: true,
            archivedAt: detail.archivedAt ?? baseSummary.archivedAt,
            role: detail.role ?? (detail.ownerId === userId ? 'OWNER' : baseSummary.role),
            color: 'gray' as const,
          };
        } catch {
          return {
            ...baseSummary,
            archived: true,
            color: 'gray' as const,
          };
        }
      }),
    );

    const sortedActive = [...activeProjects].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );

    if (sortedActive.length > 0) {
      const recentSubset = sortedActive.slice(0, 3);
      await Promise.allSettled(
        recentSubset.map(async (proj, idx) => {
          const [detailResult, membersResult] = await Promise.allSettled([
            getProjectById(proj.id, signal),
            idx === 0 ? listMembers(proj.id, signal) : Promise.resolve<ProjectMember[]>([]),
          ]);

          if (detailResult.status === 'fulfilled' && detailResult.value.role) {
            proj.role = detailResult.value.role;
          }
          if (idx === 0 && membersResult.status === 'fulfilled') {
            proj.members = membersResult.value;
          }
        }),
      );
    }

    const archivedProjects = archivedEnriched.filter(
      (project): project is ProjectSummary => project !== null,
    );

    return {
      projects: [...activeProjects, ...archivedProjects],
      source: 'api',
    };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    if (isApiUnavailableError(err)) {
      return { projects: buildMockProjectSummaries(userId, username), source: 'mock' };
    }
    throw err;
  }
}
