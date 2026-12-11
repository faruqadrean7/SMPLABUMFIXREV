import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AcademicProgramDetailView } from '@/features/public-site/components/AcademicProgramDetailView';
import {
  ACADEMIC_PROGRAMS,
  getAcademicProgramBySlug,
} from '@/features/public-site/content/academic';

export function generateStaticParams() {
  return ACADEMIC_PROGRAMS.map((program) => ({
    program: program.slug,
  }));
}

export function generateMetadata({ params }: { params: { program: string } }): Metadata {
  const detail = getAcademicProgramBySlug(params.program);
  if (!detail) {
    return {
      title: 'Program Tidak Ditemukan — SMP Laboratorium UM',
    };
  }

  return {
    title: `${detail.name} — Akademik & SPMB SMP Laboratorium UM`,
    description: detail.description,
  };
}

export default function AcademicProgramDetailPage({
  params,
}: {
  params: { program: string };
}) {
  if (params.program.toLowerCase() === 'tahfidz') {
    redirect('/akademik/tahfiz');
  }

  const program = getAcademicProgramBySlug(params.program);
  if (!program) {
    notFound();
  }

  return <AcademicProgramDetailView program={program} />;
}
