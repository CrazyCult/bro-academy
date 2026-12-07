'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { activeRuleset } from '@/lib/rules/registry';
import { NavContent } from './NavContent';
import { SearchButton } from './SearchDialog';
import { ThemeToggle } from './ThemeToggle';

export function Wordmark() {
  return (
    <Link href="/fr/" className="flex items-baseline gap-1.5 no-underline" aria-label="BRO Academy, accueil">
      <span className="text-[17px] font-extrabold tracking-tight" style={{ color: 'var(--accent)' }}>
        BRO
      </span>
      <span className="text-[17px] font-semibold tracking-tight">Academy</span>
    </Link>
  );
}

export function TopBar() {
  const [drawer, setDrawer] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawer(false);
        menuBtn.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  // Fermer le tiroir après navigation
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (drawer) setDrawer(false);
  }

  return (
    <>
      <header
        data-app-header
        className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line px-3 md:h-16 md:px-5"
        style={{ background: 'color-mix(in srgb, var(--bg) 92%, transparent)', backdropFilter: 'blur(8px)' }}
      >
        <button
          ref={menuBtn}
          type="button"
          className="btn btn-ghost btn-sm xl:hidden"
          aria-label="Ouvrir le menu"
          aria-expanded={drawer}
          aria-controls="app-drawer"
          onClick={() => setDrawer(true)}
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="xl:w-[212px]">
          <Wordmark />
        </div>
        <div className="mx-auto hidden w-full max-w-[520px] md:block">
          <SearchButton />
        </div>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <span className="md:hidden">
            <SearchButton variant="icon" />
          </span>
          <span className="tag num hidden sm:inline-flex" title={activeRuleset.gameVersion}>
            {activeRuleset.label}
          </span>
          <span className="tag hidden sm:inline-flex" title="Seule langue disponible pour l’instant">
            FR
          </span>
          <span className="hidden md:inline-flex">
            <ThemeToggle />
          </span>
        </div>
      </header>

      {drawer ? (
        <div data-app-drawer className="fixed inset-0 z-50 xl:hidden">
          <div className="absolute inset-0" style={{ background: 'color-mix(in srgb, var(--bg) 70%, transparent)' }} onClick={() => setDrawer(false)} />
          <nav
            id="app-drawer"
            aria-label="Navigation principale"
            className="absolute inset-y-0 left-0 flex w-[290px] max-w-[85vw] flex-col overflow-y-auto border-r border-line bg-surface"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-3">
              <Wordmark />
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Fermer le menu" autoFocus onClick={() => { setDrawer(false); menuBtn.current?.focus(); }}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <NavContent onNavigate={() => setDrawer(false)} />
            <div className="mt-auto border-t border-line p-3">
              <ThemeToggle withLabel />
              <p className="meta mt-3 px-1">
                Référentiel {activeRuleset.label} · {activeRuleset.gameVersion}
              </p>
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
