import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ThemeScript } from '@/components/layout/ThemeScript';
import './globals.css';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'BRO Academy — Game Laboratory', template: '%s · BRO Academy' },
  description: 'Guide communautaire non officiel et calculateurs pour Parlamentum : XP, entraînement, convois, revenus en or.',
  openGraph: { siteName: 'BRO Academy', locale: 'fr_FR', type: 'website' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0b111b' },
    { media: '(prefers-color-scheme: light)', color: '#f3f5f8' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
