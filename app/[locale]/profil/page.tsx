import type { Metadata } from 'next';
import { ProfilePage } from '@/components/content/ProfilePage';

export const metadata: Metadata = { title: 'Mon profil et mes données', robots: { index: false }, alternates: { canonical: '/fr/profil/' } };

export default function Page() {
  return <ProfilePage />;
}
