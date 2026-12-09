import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { LocaleProvider } from '@/components/i18n/LocaleProvider';
import { LOCALES, isLocale } from '@/lib/i18n';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <LocaleProvider locale={locale}>
      {/* La balise <html> est commune : on y fixe la langue avant le premier affichage. */}
      {locale !== 'fr' ? <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(locale)}` }} /> : null}
      <AppShell locale={locale}>{children}</AppShell>
    </LocaleProvider>
  );
}
