export type ProjectRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export type AssignableProjectRole = Exclude<ProjectRole, 'OWNER'>;

export interface Project {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  role?: ProjectRole;
  archivedAt?: string | null;
  boardCount?: number;
  memberCount?: number;
}

export interface ProjectBoard {
  id: string;
  name: string;
  colorHex: string;
  isArchived: boolean;
}

export interface ProjectMember {
  id: string;
  userId: string;
  username: string;
  email: string;
  role: ProjectRole;
  joinedAt?: string;
}

export interface AddProjectMemberInput {
  userId: string;
  role: AssignableProjectRole;
}

export interface UpdateProjectMemberRoleInput {
  role: AssignableProjectRole;
}

export interface TransferOwnershipInput {
  newOwnerId: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  role: ProjectRole;
  archived: boolean;
  updatedAt: string;
  archivedAt?: string;
  color?: ProjectColor;
  members: ProjectMember[];
}

export type ProjectColor = 'blue' | 'green' | 'yellow' | 'gray';
