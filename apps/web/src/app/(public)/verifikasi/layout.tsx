import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Verifikasi Dokumen',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function VerificationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
