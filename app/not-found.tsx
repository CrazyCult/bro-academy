import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-[640px] flex-col gap-3 p-8">
      <p className="micro text-muted">BRO Academy</p>
      <h1 className="h1 m-0">Page introuvable</h1>
      <p className="m-0 text-muted">Cette fiche ou cet outil n’existe pas, ou n’est pas encore publié.</p>
      <p className="m-0"><Link href="/fr/" className="text-accent underline">Retour au laboratoire</Link> · <Link href="/fr/fiches/" className="text-accent underline">Bibliothèque</Link></p>
    </main>
  );
}
