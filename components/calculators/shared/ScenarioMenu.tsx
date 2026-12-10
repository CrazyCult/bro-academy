'use client';

import { tr } from '@/lib/tr';
import { Bookmark, FolderOpen, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { deleteScenario, saveScenario, type SavedScenario } from '@/lib/local/store';
import { useScenarios } from '@/lib/local/useLocal';

/**
 * Sauvegarde locale nommée des scénarios d'un outil (A et B), et rechargement.
 * Écriture uniquement sur clic « Enregistrer » ; rien ne quitte le navigateur.
 */
export function ScenarioMenu({
  toolId, rulesetId, a, b, onLoad,
}: {
  toolId: string;
  rulesetId: string;
  a: unknown;
  b: unknown | null;
  onLoad: (s: SavedScenario) => string | null;
}) {
  const saved = useScenarios(toolId);
  const [mode, setMode] = useState<'idle' | 'save' | 'list'>('idle');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const doSave = () => {
    const n = name.trim();
    if (!n) {
      setMsg('Donne un nom au scénario.');
      return;
    }
    const r = saveScenario({ toolId, name: n, rulesetId, a, ...(b ? { b } : {}) });
    setMsg(r.ok ? `« ${n} » enregistré dans ce navigateur.` : r.reason);
    if (r.ok) {
      setMode('idle');
      setName('');
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm btn-ghost" aria-expanded={mode === 'save'} onClick={() => { setMode(mode === 'save' ? 'idle' : 'save'); setMsg(null); }}>
          <Bookmark size={15} aria-hidden="true" />
          {tr("Enregistrer")}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" aria-expanded={mode === 'list'} onClick={() => { setMode(mode === 'list' ? 'idle' : 'list'); setMsg(null); }} disabled={saved.length === 0} title={saved.length ? undefined : tr('Aucun scénario enregistré pour cet outil')}>
          <FolderOpen size={15} aria-hidden="true" />
          {tr('Mes scénarios')} <span className="num text-muted">{saved.length}</span>
        </button>
        {msg ? <span className="meta" aria-live="polite">{msg}</span> : null}
      </div>
      {mode === 'save' ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            doSave();
          }}
        >
          <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
            <span className="label">{tr("Nom du scénario")}</span>
            <input className="field" value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} placeholder={tr("ex. Force 120 avant la guerre")} />
          </label>
          <button type="submit" className="btn btn-sm btn-primary">{tr("Enregistrer")}</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setMode('idle')} aria-label={tr("Annuler")}>
            <X size={15} aria-hidden="true" />
          </button>
        </form>
      ) : null}
      {mode === 'list' && saved.length ? (
        <ul className="m-0 flex list-none flex-col gap-1 rounded-lg border border-line p-1">
          {[...saved].reverse().map((s) => (
            <li key={s.id} className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-raised">
              <button
                type="button"
                className="min-w-0 flex-1 cursor-pointer bg-transparent py-1.5 text-left"
                style={{ border: 0, color: 'inherit' }}
                onClick={() => {
                  const err = onLoad(s);
                  setMsg(err ?? `« ${s.name} » chargé.`);
                  if (!err) setMode('idle');
                }}
              >
                <span className="block truncate text-[14px] font-semibold">{s.name}</span>
                <span className="meta block">
                  {new Date(s.savedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  {s.b ? tr(' · A/B') : ''}
                  {s.rulesetId !== rulesetId ? ` · référentiel ${s.rulesetId}` : ''}
                </span>
              </button>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Supprimer « ${s.name} »`} onClick={() => deleteScenario(s.id)}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
