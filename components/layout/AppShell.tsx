import Link from 'next/link';
import type { ReactNode } from 'react';
import { activeRuleset } from '@/lib/rules/registry';
import { NavContent } from './NavContent';
import { SearchProvider } from './SearchDialog';
import { TopBar } from './TopBar';

const REPORT_URL = process.env.NEXT_PUBLIC_REPORT_URL;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SearchProvider>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Aller au contenu
      </a>
      <TopBar />
      <div className="mx-auto flex w-full max-w-[1760px]">
        <nav
          data-app-sidebar
          aria-label="Navigation principale"
          className="sticky top-16 hidden h-[calc(100vh-64px)] w-[236px] flex-none overflow-y-auto border-r border-line xl:block"
        >
          <NavContent />
        </nav>
        <main id="contenu" className="app-main w-full min-w-0 px-4 pt-5 pb-16 md:px-6 xl:px-8">
          <div className="mx-auto w-full max-w-[1520px]">{children}</div>
        </main>
      </div>
      <footer className="border-t border-line px-4 py-6 md:px-8">
        <div className="mx-auto flex max-w-[1520px] flex-col gap-2 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
          <p className="m-0">
            <strong className="text-text">BRO Academy</strong> — Guide communautaire non officiel pour Parlamentum. Le savoir fait notre force.
          </p>
          <p className="m-0 flex flex-wrap gap-x-4 gap-y-1">
            <span>Référentiel {activeRuleset.label} · {activeRuleset.gameVersion}</span>
            <Link href="/fr/sources/" className="underline underline-offset-2">Sources</Link>
            <Link href="/fr/a-propos/" className="underline underline-offset-2">À propos</Link>
            {REPORT_URL ? (
              <a href={REPORT_URL} className="underline underline-offset-2" rel="noopener noreferrer">
                Signaler une erreur
              </a>
            ) : null}
          </p>
        </div>
      </footer>
    </SearchProvider>
  );
}
