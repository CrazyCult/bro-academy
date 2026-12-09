import Link from 'next/link';

/** Page 404 commune aux deux langues (la langue de l'adresse demandée n'est pas connue ici). */
export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-[640px] flex-col gap-3 p-8">
      <p className="micro text-muted">BRO Academy</p>
      <h1 className="h1 m-0">Page introuvable · Page not found</h1>
      <p className="m-0 text-muted">Cette fiche ou cet outil n’existe pas. · This guide or tool does not exist.</p>
      <p className="m-0">
        <Link href="/fr/" className="text-accent underline">Retour au laboratoire</Link> · <Link href="/en/" className="text-accent underline" lang="en">Back to the laboratory</Link>
      </p>
    </main>
  );
}
