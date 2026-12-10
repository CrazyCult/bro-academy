'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { activeRuleset } from '@/lib/rules/registry';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { LOCALES, LOCALE_META, localePath } from '@/lib/i18n';
import { tr } from '@/lib/tr';
import { NavContent } from './NavContent';
import { SearchButton } from './SearchDialog';
import { ThemeToggle } from './ThemeToggle';

export function Wordmark() {
  const locale = useLocale();
  return (
    <Link href={`/${locale}/`} className="flex items-baseline gap-1.5 no-underline" aria-label={tr('BRO Academy, accueil')}>
      <span className="text-[17px] font-extrabold tracking-tight" style={{ color: 'var(--accent)' }}>
        {tr("BRO")}
      </span>
      <span className="text-[17px] font-semibold tracking-tight">{tr("Academy")}</span>
    </Link>
  );
}

/** Bascule de langue : même page, autre préfixe ; la requête (?s=…) est conservée côté client. */
function LanguageSwitch({ pathname }: { pathname: string }) {
  const locale = useLocale();
  return (
    <span className="flex items-center gap-1" role="group" aria-label={tr('Langue')}>
      {LOCALES.map((l) => (
        <a
          key={l}
          href={localePath(l, pathname)}
          hrefLang={l}
          lang={l}
          className="tag no-underline"
          data-no-i18n
          aria-current={l === locale ? 'true' : undefined}
          title={LOCALE_META[l].name}
          style={l === locale ? { borderColor: 'var(--accent)', color: 'var(--text)' } : undefined}
          onClick={(e) => {
            if (l === locale) return e.preventDefault();
            e.preventDefault();
            window.location.href = localePath(l, window.location.pathname) + window.location.search + window.location.hash;
          }}
        >
          {LOCALE_META[l].label}
        </a>
      ))}
    </span>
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
          aria-label={tr("Ouvrir le menu")}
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
          <span className="tag num hidden sm:inline-flex" title={tr(activeRuleset.gameVersion)}>
            {tr(activeRuleset.label)}
          </span>
          <LanguageSwitch pathname={pathname ?? '/'} />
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
            aria-label={tr("Navigation principale")}
            className="absolute inset-y-0 left-0 flex w-[290px] max-w-[85vw] flex-col overflow-y-auto border-r border-line bg-surface"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-3">
              <Wordmark />
              <button type="button" className="btn btn-ghost btn-sm" aria-label={tr("Fermer le menu")} autoFocus onClick={() => { setDrawer(false); menuBtn.current?.focus(); }}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <NavContent onNavigate={() => setDrawer(false)} />
            <div className="mt-auto border-t border-line p-3">
              <ThemeToggle withLabel />
              <p className="meta mt-3 px-1">
                {tr('Référentiel')} {tr(activeRuleset.label)} · {tr(activeRuleset.gameVersion)}
              </p>
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
