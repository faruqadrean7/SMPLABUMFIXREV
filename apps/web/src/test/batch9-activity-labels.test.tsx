import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { activitySentence, actionCategory, humanizeAction, humanizeEntity, isSystemAction } from '@/features/reports/dashboard/activity-labels';
import { ActivityFeed } from '@/features/reports/dashboard/activity-feed';

describe('BATCH9: label aktivitas audit', () => {
  it('menerjemahkan kode autentikasi dan proses sistem ke Bahasa Indonesia', () => {
    expect(humanizeAction('auth.admin_login')).toBe('masuk ke panel admin');
    expect(humanizeAction('auth.logout')).toBe('keluar');
    expect(humanizeAction('TICKET_SLA_CHECK_PROCESSED')).toBe('memeriksa SLA tiket');
    expect(humanizeAction('REMINDER_ENGINE_DISPATCH_ALL')).toBe('mengirim pengingat terjadwal');
  });

  it('menerjemahkan kode domain.verb dan kode tak dikenal', () => {
    expect(humanizeAction('student.update')).toBe('memperbarui data siswa');
    expect(humanizeAction('invoice.create')).toBe('membuat tagihan');
    expect(humanizeAction('sesuatu.yang_tidak_dikenal')).toBe('melakukan aktivitas');
    expect(humanizeAction('')).toBe('melakukan aktivitas');
  });

  it('menerjemahkan nama tabel menjadi label Indonesia', () => {
    expect(humanizeEntity('students')).toBe('data siswa');
    expect(humanizeEntity('audit_logs')).toBe('log audit');
    expect(humanizeEntity(null)).toBe('');
    expect(humanizeEntity('tabel_baru')).toBe('tabel baru');
  });

  it('mengelompokkan aksi ke kategori yang bisa dibaca', () => {
    expect(actionCategory('auth.admin_login')).toBe('Autentikasi');
    expect(actionCategory('TICKET_SLA_CHECK_PROCESSED')).toBe('Sarpras');
    expect(actionCategory('REMINDER_ENGINE_DISPATCH_ALL')).toBe('Pengingat');
    expect(actionCategory('student.update')).toBe('Kesiswaan');
  });

  it('mengenali aktor sistem', () => {
    expect(isSystemAction('Sistem')).toBe(true);
    expect(isSystemAction('')).toBe(true);
    expect(isSystemAction('superadmin')).toBe(false);
  });

  it('menyusun kalimat tanpa objek bila entitas kosong', () => {
    expect(activitySentence('superadmin', 'auth.admin_login', null)).toBe('superadmin masuk ke panel admin');
    expect(activitySentence('Sistem', 'TICKET_SLA_CHECK_PROCESSED', 'students')).toBe('Sistem memeriksa SLA tiket data siswa');
  });
});

describe('BATCH9: tampilan feed aktivitas', () => {
  const payload = {
    items: [
      {
        id: 'a1',
        action: 'auth.admin_login',
        entity: null,
        entity_id: null,
        actor_name: 'superadmin',
        actor_role: 'super_admin',
        created_at: new Date().toISOString(),
      },
      {
        id: 'a2',
        action: 'REMINDER_ENGINE_DISPATCH_ALL',
        entity: 'audit_logs',
        entity_id: null,
        actor_name: 'Sistem',
        actor_role: null,
        created_at: new Date().toISOString(),
      },
    ],
    meta: { current_page: 1, last_page: 423, per_page: 8, total: 3383 },
  };

  it('tidak pernah menampilkan kode audit mentah', () => {
    render(<ActivityFeed data={payload as never} page={1} onPageChange={() => {}} />);

    expect(screen.queryByText('auth.admin_login')).toBeNull();
    expect(screen.queryByText('REMINDER_ENGINE_DISPATCH_ALL')).toBeNull();
    expect(screen.getByText(/masuk ke panel admin/)).toBeTruthy();
    expect(screen.getByText(/mengirim pengingat terjadwal/)).toBeTruthy();
    expect(screen.getByText(/otomatis/)).toBeTruthy();
  });

  it('memformat pagination dengan pemisah ribuan', () => {
    render(<ActivityFeed data={payload as never} page={1} onPageChange={() => {}} />);

    expect(screen.getByText(/Halaman 1 dari 423 · 3\.383 entri/)).toBeTruthy();
  });
});
