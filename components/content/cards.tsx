import { tr } from '@/lib/tr';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { categoryLabel, getSheetById, sheetHref, type PublishedSheet } from '@/lib/catalog';
import { toolHref, toolsForSheet, type ToolMeta } from '@/lib/tools/registry';
import { CategoryDot } from '@/components/ui/CategoryMark';
import { ToolGlyph } from '@/components/ui/icons';

/** Carte d'outil : une action principale (Simuler) et un lien distinct vers la fiche ; pas d'interactif imbriqué. */
export function ToolCard({ tool }: { tool: ToolMeta }) {
  const sheet = getSheetById(tool.sheetId);
  return (
    <div className="panel flex h-full flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>
          <ToolGlyph icon={tool.icon} size={22} />
        </span>
        <div className="min-w-0">
          <h3 className="h3 m-0">{tr(tool.title)}</h3>
          <p className="m-0 mt-0.5 text-[13.5px] leading-5 text-muted">{tr(tool.benefit)}</p>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        {sheet ? (
          <Link href={sheetHref(sheet)} className="meta underline-offset-2 hover:underline">
            {tr('Fiche')} {sheet.id} · {categoryLabel(sheet.category)}
          </Link>
        ) : <span />}
        <Link href={toolHref(tool.id)} className="btn btn-sm btn-primary" aria-label={`${tr('Simuler :')} ${tr(tool.title)}`}>
          {tr("Simuler")}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function SheetListItem({ sheet }: { sheet: PublishedSheet }) {
  const n = toolsForSheet(sheet.id).length;
  return (
    <Link
      href={sheetHref(sheet)}
      className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 no-underline hover:bg-raised md:grid-cols-[3rem_minmax(0,1fr)_auto_auto]"
    >
      <span className="num text-[20px] font-bold" style={{ color: 'var(--accent)' }}>{sheet.id}</span>
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <CategoryDot id={sheet.category} />
          <span className="text-[15.5px] font-semibold">{tr(sheet.title)}</span>
        </span>
        <span className="meta mt-0.5 block truncate md:whitespace-normal">{tr(sheet.summary)}</span>
      </span>
      <span className="tag hidden md:inline-flex">{categoryLabel(sheet.category)}</span>
      <span className="flex items-center gap-2 text-[13px] whitespace-nowrap text-muted">
        <span className="num">{n}{tr(" outil")}{n > 1 ? 's' : ''}</span>
        <ArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  );
}
