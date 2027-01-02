import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';
import { Toaster } from '@/components/ui/toast';
import { Toaster as SonnerToaster } from 'sonner';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://smplab-um.sch.id').replace(/\/+$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'SISTLABUM - Portal Sekolah Satu Pintu Labschool UM',
    template: '%s | SMP Laboratorium UM',
  },
  description: 'Sistem Informasi Siswa Terpadu SMP Laboratorium Universitas Negeri Malang.',
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'SMP Laboratorium UM (SISTLABUM)',
    title: 'SISTLABUM - Portal Sekolah Satu Pintu Labschool UM',
    description: 'Sistem Informasi Siswa Terpadu SMP Laboratorium Universitas Negeri Malang.',
    url: SITE_URL,
    images: [{ url: '/images/logo.png', alt: 'Logo SMP Laboratorium UM' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SISTLABUM - Portal Sekolah Satu Pintu Labschool UM',
    description: 'Sistem Informasi Siswa Terpadu SMP Laboratorium Universitas Negeri Malang.',
    images: ['/images/logo.png'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans bg-slate-50 text-slate-900">
        <QueryProvider>
          <AuthProvider>
            {children}
            <Toaster />
            <SonnerToaster richColors position="top-right" />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
