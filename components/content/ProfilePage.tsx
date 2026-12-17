'use client';

import { tr } from '@/lib/tr';
import { getRenderLocale } from '@/lib/i18n';
import { BookOpen, Calculator, Save, Star, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { parseFrNumber, toFieldString } from '@/lib/formatting';
import { energyMax } from '@/lib/formulas/progression';
import { clearAll, deleteScenario, localAvailable, removeKey, saveProfile, toggleFavorite, KEYS, type Profile } from '@/lib/local/store';
import { useFavorites, useProfile, useScenarios } from '@/lib/local/useLocal';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { scenarioHref } from '@/lib/scenario';
import { getTool, toolHref } from '@/lib/tools/registry';

type Draft = Record<'level' | 'strength' | 'education' | 'economy' | 'gold', string> & { premium: boolean };

const EMPTY: Draft = { level: '', strength: '', education: '', economy: '', gold: '', premium: false };

function toDraft(p: Profile | null): Draft {
  if (!p) return EMPTY;
  return { level: toFieldString(p.level), strength: toFieldString(p.strength), education: toFieldString(p.education), economy: toFieldString(p.economy), gold: toFieldString(p.gold), premium: p.premium };
}

const FIELDS: { k: keyof Omit<Draft, 'premium'>; label: string; integer: boolean; optional?: boolean; max: number }[] = [
  { k: 'level', label: 'Niveau', integer: true, max: 1000 },
  { k: 'strength', label: 'Force', integer: true, optional: true, max: 3000 },
  { k: 'education', label: 'Éducation (facultatif)', integer: true, optional: true, max: 3000 },
  { k: 'economy', label: 'Économie (facultatif)', integer: true, optional: true, max: 3000 },
  { k: 'gold', label: 'Réserve d’or (facultatif)', integer: false, optional: true, max: 1e9 },
];

/** Page « Mon profil et mes données » : profil local, favoris, scénarios, effacement. */
export function ProfilePage() {
  const profile = useProfile();
  const favorites = useFavorites();
  const scenarios = useScenarios();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState('');
  const d = draft ?? toDraft(profile);
  const available = typeof window === 'undefined' ? true : localAvailable();

  const errors: Partial<Record<keyof Draft, string>> = {};
  const values: Partial<Record<string, number | null>> = {};
  for (const f of FIELDS) {
    const r = parseFrNumber(d[f.k], { integer: f.integer, optional: f.optional });
    if (!r.ok) errors[f.k] = r.message;
    else if (r.value !== null && (r.value < (f.k === 'level' ? 1 : 0) || r.value > f.max)) errors[f.k] = `Entre ${f.k === 'level' ? 1 : 0} et ${f.max}.`;
    else values[f.k] = r.value;
  }
  const valid = Object.keys(errors).length === 0;

  const save = () => {
    if (!valid) return;
    const ok = saveProfile({
      level: values.level as number, strength: values.strength ?? null, education: values.education ?? null, economy: values.economy ?? null,
      gold: values.gold ?? null, premium: d.premium, updatedAt: new Date().toISOString(),
    });
    setDraft(null);
    setMsg(ok ? tr('Profil enregistré dans ce navigateur.') : tr('Stockage local indisponible : profil non enregistré.'));
  };

  return (
    <div className="flex max-w-[1000px] flex-col gap-8">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Paramètres")}</div>
        <h1 className="h1 m-0">{tr("Mon profil et mes données")}</h1>
        <p className="m-0 max-w-[70ch] text-muted">
          {tr('Tout reste dans ce navigateur : aucun compte, aucun identifiant ni jeton Parlamentum, aucun envoi. Le profil ne lit pas le jeu et ne le modifie pas ; il sert seulement à remplir les calculateurs quand tu cliques « Utiliser mon profil ».')}
        </p>
        {!available ? <p className="m-0 font-semibold" style={{ color: 'var(--warning)' }}>{tr("Stockage local indisponible dans ce navigateur (mode privé ?) : rien ne pourra être enregistré.")}</p> : null}
      </header>

      <section aria-labelledby="p-h" className="panel panel-pad">
        <h2 id="p-h" className="h2 m-0 mb-1">{tr("Profil joueur")}</h2>
        <p className="meta mt-0 mb-4">
          {profile ? `${tr('Enregistré le')} ${new Date(profile.updatedAt).toLocaleString(getRenderLocale() === 'en' ? 'en-GB' : 'fr-FR')}. ` : `${tr('Aucun profil enregistré.')} `}
          {tr('Recopie tes valeurs depuis le jeu ; le site ne les vérifie pas.')}
        </p>
        <form
          className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {FIELDS.map((f) => (
            <label key={f.k} className="flex flex-col gap-1.5">
              <span className="label">{tr(f.label)}</span>
              <input
                className="field"
                inputMode={f.integer ? 'numeric' : 'decimal'}
                value={d[f.k]}
                aria-invalid={errors[f.k] && d[f.k] !== '' ? 'true' : undefined}
                onChange={(e) => setDraft({ ...d, [f.k]: e.target.value })}
              />
              {errors[f.k] && d[f.k] !== '' ? <span className="text-[12.5px]" style={{ color: 'var(--danger)' }}>{errors[f.k]}</span> : null}
            </label>
          ))}
          <label className="flex min-h-[40px] items-center gap-3 self-end">
            <input type="checkbox" className="h-[18px] w-[18px]" style={{ accentColor: 'var(--accent-solid)' }} checked={d.premium} onChange={(e) => setDraft({ ...d, premium: e.target.checked })} />
            <span className="label">{tr("Premium actif")}</span>
          </label>
          <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-3">
            <button type="submit" className="btn btn-primary btn-sm" disabled={!valid || !available}>
              <Save size={15} aria-hidden="true" />
              {tr("Enregistrer mon profil")}
            </button>
            {profile ? (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => { removeKey(KEYS.profile); setDraft(null); setMsg('Profil supprimé.'); }}>
                <Trash2 size={15} aria-hidden="true" />
                {tr("Supprimer le profil")}
              </button>
            ) : null}
            <span className="meta" aria-live="polite">{msg || (!valid && available ? (d.level.trim() === '' ? tr('Saisis au moins ton niveau pour enregistrer.') : tr('Corrige le champ signalé pour enregistrer.')) : '')}</span>
          </div>
        </form>
        {profile ? (
          <p className="meta mt-3 mb-0">
            Repère calculé : énergie maximale {energyMax(rs, profile.level)}{tr(" au niveau ")}{profile.level}.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="f-h">
        <h2 id="f-h" className="h2 m-0 mb-3">{tr("Favoris")} <span className="num text-muted">{favorites.length}</span></h2>
        {favorites.length ? (
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
            {favorites.map((f) => {
              const sheet = f.kind === 'sheet' ? getSheetById(f.id) : undefined;
              const tool = f.kind === 'tool' ? getTool(f.id) : undefined;
              const href = sheet ? sheetHref(sheet) : tool ? toolHref(tool.id) : null;
              const title = sheet ? `Fiche ${sheet.id} — ${tr(sheet.title)}` : tool?.title ?? `${f.id} (plus disponible)`;
              return (
                <li key={f.kind + f.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                  {f.kind === 'sheet' ? <BookOpen size={16} aria-hidden="true" className="text-muted" /> : <Calculator size={16} aria-hidden="true" className="text-muted" />}
                  {href ? <Link href={href} className="min-w-0 flex-1 truncate text-[14px] font-semibold no-underline hover:underline">{title}</Link> : <span className="min-w-0 flex-1 truncate text-muted">{title}</span>}
                  <button type="button" className="btn btn-sm btn-ghost" aria-label={`${tr('Retirer')} ${title} ${tr('des favoris')}`} onClick={() => toggleFavorite(f.kind, f.id)}>
                    <Star size={15} aria-hidden="true" fill="var(--accent-solid)" style={{ color: 'var(--accent)' }} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="meta m-0">{tr("Aucun favori. Utilise l’étoile « Favori » sur une fiche ou un calculateur.")}</p>
        )}
      </section>

      <section aria-labelledby="s-h">
        <h2 id="s-h" className="h2 m-0 mb-3">{tr("Scénarios enregistrés")} <span className="num text-muted">{scenarios.length}</span></h2>
        {scenarios.length ? (
          <div className="scroll-x rounded-xl border border-line bg-surface">
            <table className="tbl">
              <thead><tr><th>{tr("Nom")}</th><th>{tr("Outil")}</th><th>{tr("Enregistré")}</th><th className="n">{tr("Actions")}</th></tr></thead>
              <tbody>
                {[...scenarios].reverse().map((s) => {
                  const tool = getTool(s.toolId);
                  return (
                    <tr key={s.id}>
                      <td className="font-semibold">{s.name}{s.b !== undefined ? <span className="tag ml-2">{tr("A/B")}</span> : null}</td>
                      <td>{tool?.title ?? s.toolId}</td>
                      <td className="whitespace-nowrap">{new Date(s.savedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}{s.rulesetId !== rs.id ? <span className="meta block">{tr("référentiel ")}{s.rulesetId}</span> : null}</td>
                      <td className="n whitespace-nowrap">
                        {tool ? <a className="btn btn-sm" href={scenarioHref(toolHref(tool.id), tool.id, s.rulesetId, s.a, s.b ?? null)}>{tr("Ouvrir")}</a> : null}
                        <button type="button" className="btn btn-sm btn-ghost ml-1" aria-label={`Supprimer « ${s.name} »`} onClick={() => deleteScenario(s.id)}>
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="meta m-0">{tr("Aucun scénario. Dans un calculateur, « Enregistrer » garde les entrées (A et B) sous un nom.")}</p>
        )}
      </section>

      <section aria-labelledby="c-h" className="rounded-xl border p-4" style={{ borderColor: 'color-mix(in srgb, var(--danger) 40%, transparent)' }}>
        <h2 id="c-h" className="h3 m-0 mb-1">{tr("Effacer toutes les données locales")}</h2>
        <p className="meta mt-0 mb-3">{tr("Profil, favoris, scénarios et thème de ce navigateur. Irréversible.")}</p>
        <button
          type="button"
          className="btn btn-sm"
          style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
          onClick={() => {
            const n = clearAll();
            document.documentElement.setAttribute('data-theme', 'dark');
            setDraft(null);
            setMsg(`${n} donnée${n > 1 ? 's' : ''} locale${n > 1 ? 's' : ''} effacée${n > 1 ? 's' : ''}.`);
          }}
        >
          <Trash2 size={15} aria-hidden="true" />
          {tr("Tout effacer")}
        </button>
      </section>
    </div>
  );
}
