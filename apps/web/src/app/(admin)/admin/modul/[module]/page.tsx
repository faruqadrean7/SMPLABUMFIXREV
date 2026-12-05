'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { TuSubmoduleWorkspace } from '@/features/tata-usaha/tu-submodule-workspace';
import { HrmSubmoduleWorkspace } from '@/features/hrm/hrm-submodule-workspace';
import { KesiswaanSubmoduleWorkspace } from '@/features/kesiswaan/kesiswaan-submodule-workspace';
import { AkademikSubmoduleWorkspace } from '@/features/akademik/akademik-submodule-workspace';
import { KeuanganSubmoduleWorkspace } from '@/features/keuangan/keuangan-submodule-workspace';
import { AbsensiSubmoduleWorkspace } from '@/features/absensi/absensi-submodule-workspace';
import { SarprasSubmoduleWorkspace } from '@/features/sarpras/sarpras-submodule-workspace';
import { PerpustakaanSubmoduleWorkspace } from '@/features/perpustakaan/perpustakaan-submodule-workspace';
import { BkSubmoduleWorkspace } from '@/features/bk/bk-submodule-workspace';
import { HumasSubmoduleWorkspace } from '@/features/humas/humas-submodule-workspace';
import { UksSubmoduleWorkspace } from '@/features/uks/uks-submodule-workspace';
import { EkskulSubmoduleWorkspace } from '@/features/ekstrakurikuler/ekskul-submodule-workspace';
import { DigitalLearningSubmoduleWorkspace } from '@/features/digital-learning/digital-learning-submodule-workspace';
import { PelaporanSubmoduleWorkspace } from '@/features/pelaporan/pelaporan-submodule-workspace';
import { EcosystemSubmoduleView } from '@/components/shared/ecosystem-submodule-view';

const DEFAULT_SUBMODULE: Record<string, string> = {
  'tata-usaha': 'surat-masuk-keluar',
  kepegawaian: 'identitas-keluarga',
  kesiswaan: 'data-keluarga',
  akademik: 'kurikulum',
  keuangan: 'uang-kegiatan',
  absensi: 'qr-code',
  sarpras: 'inventaris-ruangan',
  perpustakaan: 'kategori-buku',
  bk: 'penanganan-kasus',
  humas: 'media-sosial',
  uks: 'data-kesehatan-siswa',
  ekstrakurikuler: 'pembina-anggota',
  'digital-learning': 'video-pembelajaran',
  pelaporan: 'evaluasi-rekap',
};

export default function EcosystemModuleIndexPage() {
  const params = useParams<{ module: string }>();
  const moduleSlug = params?.module ?? '';
  const submoduleSlug = DEFAULT_SUBMODULE[moduleSlug] ?? '';

  if (moduleSlug === 'tata-usaha') return <TuSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'kepegawaian') return <HrmSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'kesiswaan') return <KesiswaanSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'akademik') return <AkademikSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'keuangan') return <KeuanganSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'absensi') return <AbsensiSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'sarpras') return <SarprasSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'perpustakaan') return <PerpustakaanSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'bk') return <BkSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'humas') return <HumasSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'uks') return <UksSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'ekstrakurikuler') return <EkskulSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'digital-learning') return <DigitalLearningSubmoduleWorkspace submoduleSlug={submoduleSlug} />;
  if (moduleSlug === 'pelaporan') return <PelaporanSubmoduleWorkspace submoduleSlug={submoduleSlug} />;

  return <EcosystemSubmoduleView moduleSlug={moduleSlug} submoduleSlug={submoduleSlug} />;
}
