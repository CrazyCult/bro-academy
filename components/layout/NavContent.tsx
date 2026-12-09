'use client';

import { BookOpen, Calculator, ChevronRight, Compass, FlaskConical, History, Info, Library, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { CATEGORIES, PLANNED_SHEETS, PUBLISHED_SHEETS, sheetHref } from '@/lib/catalog';
import { CategoryDot } from '@/components/ui/CategoryMark';

const PRIMARY = [
  { href: '/fr/', label: 'Accueil', icon: FlaskConical, exact: true },
  { href: '/fr/calculateurs/', label: 'Calculateurs', icon: Calculator },
  { href: '/fr/fiches/', label: 'Bibliothèque', icon: Library, exact: true },
  { href: '/fr/debuter/', label: 'Débuter', icon: Compass },
];

const SECONDARY = [
  { href: '/fr/profil/', label: 'Profil et données', icon: UserRound },
  { href: '/fr/mises-a-jour/', label: 'Mises à jour', icon: History },
  { href: '/fr/sources/', label: 'Sources', icon: BookOpen },
  { href: '/fr/a-propos/', label: 'À propos', icon: Info },
];

function norm(p: string) {
  return p.endsWith('/') ? p : p + '/';
}

function NavItem({ href, label, icon: Icon, active, onNavigate, indent = false, children }: {
  href: string; label: string; icon?: typeof Calculator; active: boolean; onNavigate?: () => void; indent?: boolean; children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className="flex min-h-[40px] items-center gap-3 rounded-lg py-1.5 pr-3 text-[14px] no-underline"
      style={{
        paddingLeft: indent ? 30 : 12,
        background: active ? 'var(--surface-raised)' : undefined,
        boxShadow: active ? 'inset 3px 0 0 var(--accent)' : undefined,
        color: active ? 'var(--text)' : 'var(--muted)',
        fontWeight: active ? 620 : 500,
      }}
    >
      {Icon ? <Icon size={18} aria-hidden="true" className="flex-none" /> : null}
      {children ?? <span className="truncate">{label}</span>}
    </Link>
  );
}

export function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const path = norm(usePathname() ?? '/');
  const isActive = (href: string, exact?: boolean) => (exact ? path === href : path.startsWith(href));
  const cats = CATEGORIES.filter((c) => PUBLISHED_SHEETS.some((s) => s.category === c.id));
  // Avec 34 fiches, seules la catégorie de la fiche ouverte est dépliée ; les autres restent à un clic.
  const activeCat = PUBLISHED_SHEETS.find((s) => path.startsWith(sheetHref(s)))?.category;
  const [openCats, setOpenCats] = useState<Record<string, boolean>>(() => Object.fromEntries(cats.map((c) => [c.id, c.id === activeCat])));

  return (
    <div className="flex flex-col gap-5 p-3">
      <div>
        <div className="micro px-3 pb-2 text-muted">Laboratoire</div>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {PRIMARY.map((n) => (
            <li key={n.href}>
              <NavItem {...n} active={isActive(n.href, n.exact)} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="micro px-3 pb-2 text-muted">Fiches publiées</div>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {cats.map((c) => {
            const sheets = PUBLISHED_SHEETS.filter((s) => s.category === c.id);
            const open = openCats[c.id] ?? c.id === activeCat;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenCats((o) => ({ ...o, [c.id]: !open }))}
                  className="flex min-h-[40px] w-full cursor-pointer items-center gap-3 rounded-lg bg-transparent px-3 text-left text-[14px] font-medium text-text hover:bg-raised"
                  style={{ border: 0 }}
                >
                  <ChevronRight size={14} aria-hidden="true" style={{ transform: open ? 'rotate(90deg)' : undefined, transition: 'transform 150ms' }} />
                  <CategoryDot id={c.id} />
                  <span className="flex-1">{c.label}</span>
                  <span className="meta num">{sheets.length}</span>
                </button>
                {open ? (
                  <ul className="m-0 list-none p-0">
                    {sheets.map((s) => (
                      <li key={s.id}>
                        <NavItem href={sheetHref(s)} label={s.shortTitle} active={path.startsWith(sheetHref(s))} onNavigate={onNavigate} indent>
                          <span className="num text-[12px] font-semibold" style={{ color: 'var(--accent)' }}>
                            {s.id}
                          </span>
                          <span className="truncate">{s.shortTitle}</span>
                        </NavItem>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
        {PLANNED_SHEETS.length ? (
          <Link href="/fr/fiches/#feuille-de-route" onClick={onNavigate} className="meta mt-2 block px-3 py-1 underline-offset-2 hover:underline">
            Fiches en préparation : feuille de route
          </Link>
        ) : null}
      </div>

      <div>
        <div className="micro px-3 pb-2 text-muted">Référence</div>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {SECONDARY.map((n) => (
            <li key={n.href}>
              <NavItem {...n} active={isActive(n.href)} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
