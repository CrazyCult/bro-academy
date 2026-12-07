import type { Metadata } from 'next';
import Link from 'next/link';

/** La route / redirige vers /fr (vercel.json fait la redirection côté serveur ; ceci couvre l'export statique). */
export const metadata: Metadata = { title: 'BRO Academy', robots: { index: false } };

export default function Root() {
  return (
    <>
      <meta httpEquiv="refresh" content="0; url=/fr/" />
      <main className="p-8">
        <p>
          <Link href="/fr/" className="underline">Continuer vers BRO Academy (français)</Link>
        </p>
      </main>
    </>
  );
}
