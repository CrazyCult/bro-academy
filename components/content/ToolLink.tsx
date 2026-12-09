import { tr } from '@/lib/tr';
import Link from 'next/link';
import { getTool, toolHref } from '@/lib/tools/registry';

/** Lien vers un calculateur publié ; casse le build si l'outil n'existe pas (aucun lien mort). */
export function ToolLink({ id, children }: { id: string; children?: React.ReactNode }) {
  const t = getTool(id);
  if (!t) throw new Error(`ToolLink : outil inconnu ou non publié « ${id} »`);
  return <Link href={toolHref(t.id)}>{children ?? tr(t.title)}</Link>;
}
