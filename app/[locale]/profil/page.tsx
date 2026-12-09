import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import { ProfilePage } from '@/components/content/ProfilePage';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "profil/", "Mon profil et mes données", undefined, { robots: { index: false } });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  return <ProfilePage />;
}
