import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HumasSubmoduleWorkspace } from '@/features/humas/humas-submodule-workspace';
import { humasApi } from '@/features/humas/humas-api';
import * as AuthProvider from '@/providers/auth-provider';

const mockSummary = {
  social_posts_total: 4,
  social_posts_published: 2,
  social_posts_scheduled: 2,
  activity_docs_total: 3,
  broadcasts_sent: 5,
  partnerships_active: 3,
  partnerships_expiring_soon: 1,
  partnerships_expired: 0,
};

describe('Modul 11 Humas Workspace UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-hum-1',
        username: 'humassmplab',
        roles: ['public_relations'],
        permissions: ['guest.book.read', 'cms.site.manage', 'cms.post.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(humasApi, 'getSummary').mockResolvedValue(mockSummary);
  });

  it('merender mitra-industri dengan pelacak MoU segera habis dan ConfirmDialog hapus', async () => {
    vi.spyOn(humasApi, 'listPartnerships').mockResolvedValue([
      {
        id: 'prt-1',
        partner_name: 'PT Edukasi Digital',
        mou_number: 'MOU/2026/001',
        partner_type: 'industri',
        contact_person: 'Ibu Rina',
        phone: '08123456789',
        scope: 'Kunjungan industri & literasi digital',
        valid_from: '2026-01-01',
        valid_until: '2027-01-07',
        status: 'active',
        is_expired: false,
        days_remaining: 25,
      },
    ]);
    const deleteSpy = vi.spyOn(humasApi, 'deletePartnership').mockResolvedValue(undefined);

    render(<HumasSubmoduleWorkspace submoduleSlug="mitra-industri" />);

    expect(await screen.findByText('PT Edukasi Digital')).toBeInTheDocument();
    expect(screen.getByText('Segera Berakhir (25 hari)')).toBeInTheDocument();
    expect(screen.getByText(/Segera habis \(≤60 hari\): 1/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus mitra PT Edukasi Digital' }));
    expect(await screen.findByText('Konfirmasi Hapus Data Humas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ya, Hapus' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('prt-1');
    });
  });

  it('mendukung publikasi media-sosial, kirim siaran draf, dan menyembunyikan aksi tulis bagi read-only', async () => {
    vi.spyOn(humasApi, 'listSocialPosts').mockResolvedValue([
      {
        id: 'sp-1',
        platform: 'instagram',
        title: 'Open House SMP LAB',
        post_url: 'https://instagram.com/p/openhouse',
        scheduled_date: '2026-12-15',
        status: 'terjadwal',
      },
    ]);
    const publishSpy = vi.spyOn(humasApi, 'updateSocialPost').mockResolvedValue({
      id: 'sp-1',
      platform: 'instagram',
      title: 'Open House SMP LAB',
      post_url: 'https://instagram.com/p/openhouse',
      scheduled_date: '2026-12-15',
      status: 'dipublikasikan',
    });

    const { rerender } = render(<HumasSubmoduleWorkspace submoduleSlug="media-sosial" />);
    expect(await screen.findByText('Open House SMP LAB')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buka Tautan Konten' })).toHaveAttribute(
      'href',
      'https://instagram.com/p/openhouse'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Publikasikan' }));
    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledWith('sp-1', { status: 'dipublikasikan' });
    });

    // User resepsionis / read-only tidak memiliki cms.site.manage atau cms.post.manage
    vi.spyOn(AuthProvider, 'useAuth').mockReturnValue({
      user: {
        id: 'u-ro',
        username: 'resepsionis_tu',
        roles: ['admin_tu'],
        permissions: ['guest.book.read', 'guest.book.manage'],
      },
      isLoading: false,
      isAuthenticated: true,
    } as never);

    vi.spyOn(humasApi, 'listParentBroadcasts').mockResolvedValue([
      {
        id: 'bc-1',
        title: 'Undangan Komite Sekolah',
        channel: 'portal_wali',
        target_audience: 'Semua Orang Tua',
        message_body: 'Rapat komite hari Sabtu.',
        sent_date: '2026-12-14',
        status: 'draf',
      },
    ]);

    rerender(<HumasSubmoduleWorkspace submoduleSlug="komunikasi-orang-tua" />);
    expect(await screen.findByText('Undangan Komite Sekolah')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tambah Data Humas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kirim Siaran' })).not.toBeInTheDocument();
  });
});
