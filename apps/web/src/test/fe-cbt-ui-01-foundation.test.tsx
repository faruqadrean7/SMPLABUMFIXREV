import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CbtExamShell, CbtPreparationStepper, CbtQuestionCard, CbtStatusBadge, CbtStatusNotice, CbtStudentMotivationCard } from '@/components/cbt';

describe('FE-CBT-UI-01: shared CBT UI foundation', () => {
  it('renders Indonesian status labels with accessible status text', () => {
    render(<CbtStatusBadge status="disconnected" />);

    expect(screen.getByText('Terputus')).toBeInTheDocument();
  });

  it('renders a warning notice with title and description', () => {
    render(<CbtStatusNotice status="locked" title="Ujian terkunci" description="Hubungi pengawas ruang." />);

    expect(screen.getByRole('status')).toHaveTextContent('Ujian terkunci');
    expect(screen.getByRole('status')).toHaveTextContent('Hubungi pengawas ruang.');
  });

  it('exposes question progress and required state', () => {
    render(
      <CbtQuestionCard questionNumber={3} totalQuestions={20} questionType="Pilihan ganda" points={2} required>
        Pilih jawaban yang paling tepat.
      </CbtQuestionCard>
    );

    expect(screen.getByRole('heading', { name: 'Soal 3 dari 20' })).toBeInTheDocument();
    expect(screen.getByText('Wajib dijawab')).toBeInTheDocument();
    expect(screen.getByLabelText('2 poin')).toBeInTheDocument();
  });

  it('keeps the main content and sidebar in a semantic responsive frame', () => {
    render(
      <CbtExamShell header={<span>Header ujian</span>} sidebar={<span>Nomor soal</span>}>
        <p>Isi ujian</p>
      </CbtExamShell>
    );

    expect(screen.getByRole('banner')).toHaveTextContent('Header ujian');
    expect(screen.getByRole('main')).toHaveTextContent('Isi ujian');
    expect(screen.getByRole('complementary', { name: 'Navigasi ujian' })).toHaveTextContent('Nomor soal');
  });

  it('shows the four preparation steps and marks completed work', () => {
    const { container } = render(<CbtPreparationStepper activeStep={4} completedSteps={[1, 2, 3]} />);

    expect(screen.getByRole('list', { name: 'Tahapan persiapan ujian' })).toHaveTextContent('Peserta & kartu');
    expect(container.querySelectorAll('svg')).toHaveLength(3);
    expect(screen.getByLabelText('Tahapan persiapan ujian')).toBeInTheDocument();
  });

  it('shows encouragement and light gamification from student progress', () => {
    render(<CbtStudentMotivationCard completedExams={2} averageScore={90} nextExamTitle="UTS Matematika" />);

    expect(screen.getByRole('heading', { name: 'Semangat, kamu bisa!' })).toBeInTheDocument();
    expect(screen.getByText('Lencana Konsisten')).toBeInTheDocument();
    expect(screen.getByText('UTS Matematika')).toBeInTheDocument();
  });
});
