import { describe, expect, it } from 'vitest';
import { canAccessProctorWorkspace, canManageProctorSessions } from '@/lib/cbt/proctor-access';
import type { User } from '@/types/auth';

const user = (roles: string[], permissions: string[] = []): User =>
  ({
    id: 'user-proctor-test',
    schoolId: 'school-test',
    username: 'proctor-test',
    email: 'proctor@example.test',
    phone: null,
    status: 'active',
    mustChangePassword: false,
    lastLoginAt: null,
    roles,
    permissions,
    profile: {},
  }) as User;

describe('FE-CBT-PROCTOR-01: ruang pengawas terpisah', () => {
  it('mengizinkan supervisor membuka workspace tanpa membuka shell admin', () => {
    expect(canAccessProctorWorkspace(user(['supervisor']))).toBe(true);
    expect(canManageProctorSessions(user(['supervisor']))).toBe(false);
  });

  it('mengizinkan akun berpermission CBT melakukan aksi sesi', () => {
    const proctor = user(['teacher'], ['cbt.proctor.action']);
    expect(canAccessProctorWorkspace(proctor)).toBe(true);
    expect(canManageProctorSessions(proctor)).toBe(true);
  });

  it('menolak siswa dan akun tanpa permission proctor', () => {
    expect(canAccessProctorWorkspace(user(['student']))).toBe(false);
    expect(canAccessProctorWorkspace(user(['teacher']))).toBe(false);
  });
});
