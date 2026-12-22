import type { User } from '@/types/auth';
import { hasPermission, sanitizeRoles } from '@/lib/rbac/evaluator';

/** Access policy for the dedicated proctor workspace. Backend remains authoritative. */
export function canAccessProctorWorkspace(user: User | null | undefined): boolean {
  if (!user) return false;
  const roles = sanitizeRoles(user.roles);
  return roles.includes('supervisor') || hasPermission(user, 'cbt.proctor.action');
}

export function canManageProctorSessions(user: User | null | undefined): boolean {
  return hasPermission(user, 'cbt.proctor.action');
}
