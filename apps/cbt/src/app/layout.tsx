import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portal CBT | SISTLABUM',
  description: 'Portal ujian berbasis komputer SISTLABUM.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
