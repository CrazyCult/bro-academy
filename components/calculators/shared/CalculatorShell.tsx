'use client';

import { ArrowLeftRight, BookOpen, Check, Copy, ExternalLink, GitCompareArrows, Printer, RotateCcw, Share2, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { fmtNum } from '@/lib/formatting';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { SOURCES } from '@/lib/rules/sources';
import type { CalcResult } from '@/lib/rules/types';
import { SCENARIO_VERSION, decodeScenario, encodeScenario } from '@/lib/scenario';
import { toolHref } from '@/lib/tools/registry';
import { ToolGlyph } from '@/components/ui/icons';
import { FormContext, errorsByField } from './context';
import { FormulaDisclosure, Notice } from './results';
import type { CompareMetric, ToolDef } from './types';

type Props<I, R> = {
  def: ToolDef<I, R>;
  /** Intégré dans une fiche (lien vers la page dédiée) ou page indépendante (lien vers la fiche). */
  context: 'sheet' | 'standalone';
  /** Seul l'outil actif écrit le scénario dans l'URL. */
  syncUrl: boolean;
};

const STATUS_LABEL: Record<CalcResult<unknown>['status'], { label: string; help: string; color: string }> = {
  'exact-model': { label: 'Modèle exact', help: 'Exact dans le modèle documenté du référentiel ; pas une garantie du serveur de jeu.', color: 'var(--positive)' },
  estimate: { label: 'Estimation', help: 'Résultat dépendant d’hypothèses ou de règles non confirmées.', color: 'var(--warning)' },
  unavailable: { label: 'Indisponible', help: 'Données nécessaires inconnues.', color: 'var(--muted)' },
};

function flatten(x: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (x && typeof x === 'object' && !Array.isArray(x)) {
    for (const [k, v] of Object.entries(x)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix] = JSON.stringify(x);
  return out;
}

function deltaWord(kind: CompareMetric['kind'], d: number): string {
  if (d === 0) return 'identique';
  switch (kind) {
    case 'cost':
      return d > 0 ? 'plus cher' : 'moins cher';
    case 'time':
      return d > 0 ? 'plus long' : 'plus court';
    case 'gain':
      return d > 0 ? 'gain supérieur' : 'gain inférieur';
    default:
      return '';
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function todayFr(): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
}

export function CalculatorShell<I, R>({ def, context, syncUrl }: Props<I, R>) {
  const uid = useId().replace(/[:«»]/g, '');
  const [a, setA] = useState<I>(def.defaults);
  const [b, setB] = useState<I | null>(null);
  const [editing, setEditing] = useState<'A' | 'B'>('A');
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const [linkIssue, setLinkIssue] = useState<string | null>(null);
  const [fromLink, setFromLink] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'fail'; text: string; fallback?: string } | null>(null);
  const [announce, setAnnounce] = useState('');
  const loaded = useRef(false);
  const sheet = getSheetById(def.meta.sheetId);

  // Lecture du scénario partagé (?s=) au montage.
  useEffect(() => {
    if (!syncUrl || loaded.current) return;
    loaded.current = true;
    const params = new URLSearchParams(window.location.search);
    const s = params.get('s');
    if (!s) return;
    const res = decodeScenario<I>(s, def.meta.id, def.schema);
    /* eslint-disable react-hooks/set-state-in-effect -- import unique d'un scénario partagé depuis l'URL */
    if (!res.ok) {
      // Un lien destiné à un autre outil de la même fiche n'est pas une erreur ici.
      if (res.reason !== 'Ce lien concerne un autre calculateur.') setLinkIssue(res.reason);
      return;
    }
    setA(res.a);
    setB(res.b);
    setFromLink(true);
    if (res.rulesetId && res.rulesetId !== rs.id) setLinkIssue(`Lien créé avec le référentiel ${res.rulesetId} : recalculé avec ${rs.label}.`);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [syncUrl, def.meta.id, def.schema]);

  const encoded = useMemo(
    () => encodeScenario<I>({ v: SCENARIO_VERSION, t: def.meta.id, r: rs.id, a, ...(b ? { b } : {}) }),
    [a, b, def.meta.id],
  );

  // Écriture du scénario dans l'URL (sans navigation ni appel réseau).
  useEffect(() => {
    if (!syncUrl || !loaded.current) return;
    const t = setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('s', encoded);
      if (context === 'sheet') url.searchParams.set('outil', def.meta.id);
      window.history.replaceState(window.history.state, '', url.toString());
    }, 250);
    return () => clearTimeout(t);
  }, [encoded, syncUrl, context, def.meta.id]);

  const calcA = useMemo(() => def.compute(rs, a), [def, a]);
  const calcB = useMemo(() => (b ? def.compute(rs, b) : null), [def, b]);
  const current = editing === 'B' && b ? b : a;
  const calcCurrent = editing === 'B' && calcB ? calcB : calcA;
  const setCurrent = useCallback((next: I) => (editing === 'B' ? setB(next) : setA(next)), [editing]);

  const reportInvalid = useCallback((name: string, inv: boolean) => {
    setInvalid((prev) => (Boolean(prev[name]) === inv ? prev : { ...prev, [name]: inv }));
  }, []);
  const pendingInvalid = Object.values(invalid).some(Boolean);

  const fieldErrors = useMemo(() => (calcCurrent.ok ? {} : errorsByField(calcCurrent.errors)), [calcCurrent]);
  const formCtx = useMemo(
    () => ({ idPrefix: `${uid}-${editing}`, errorFor: (n: string) => fieldErrors[n], reportInvalid }),
    [uid, editing, fieldErrors, reportInvalid],
  );

  // Annonce différée du résumé pour les lecteurs d'écran.
  useEffect(() => {
    if (!calcCurrent.ok) return;
    const t = setTimeout(() => setAnnounce(def.summary(calcCurrent.value.result, current)), 900);
    return () => clearTimeout(t);
  }, [calcCurrent, current, def]);

  useEffect(() => {
    if (!feedback || feedback.kind === 'fail') return;
    const t = setTimeout(() => setFeedback(null), 2200);
    return () => clearTimeout(t);
  }, [feedback]);

  const shareUrl = () => {
    const base = window.location.origin + toolHref(def.meta.id);
    return `${base}?s=${encoded}`;
  };

  const sheetLink = sheet ? `${sheetHref(sheet)}?outil=${def.meta.id}&s=${encoded}#simuler` : null;
  const toolLink = `${toolHref(def.meta.id)}?s=${encoded}`;

  const metricsA = calcA.ok ? def.compare(calcA.value.result, a) : null;
  const metricsB = calcB && calcB.ok && b ? def.compare(calcB.value.result, b) : null;
  const diffs = useMemo(() => {
    if (!b) return [];
    const fa = flatten(a);
    const fb = flatten(b);
    return Object.keys({ ...fa, ...fb })
      .filter((k) => fa[k] !== fb[k])
      .map((k) => def.labels[k] ?? k);
  }, [a, b, def.labels]);

  const buildCopy = () => {
    const head = `BRO Academy · ${def.meta.title} (Fiche ${def.meta.sheetId}) · Référentiel ${rs.label} · ${todayFr()}`;
    const lines = [head];
    if (b && metricsA && metricsB) {
      lines.push('Comparaison de scénarios :');
      for (const m of metricsA) {
        const mb = metricsB.find((x) => x.id === m.id);
        const va = m.value === null ? '—' : `${m.format(m.value)}${m.unit ? ' ' + m.unit : ''}`;
        const vb = !mb || mb.value === null ? '—' : `${mb.format(mb.value)}${mb.unit ? ' ' + mb.unit : ''}`;
        lines.push(`• ${m.label} : A ${va} | B ${vb}`);
      }
      lines.push(`Différences d’entrée : ${diffs.join(', ') || 'aucune'}`);
    } else if (calcA.ok) {
      const c = def.copy(calcA.value.result, a);
      lines.push(`Entrées : ${c.inputs}`, `Résultats : ${c.outputs}`);
      lines.push(`Hypothèses : ${calcA.value.assumptions.join(' ')}`);
    }
    lines.push(`Lien : ${shareUrl()}`);
    return lines.join('\n');
  };

  const onCopy = async () => {
    const text = buildCopy();
    const ok = await copyText(text);
    setFeedback(ok ? { kind: 'ok', text: 'Résultat copié' } : { kind: 'fail', text: 'Copie impossible : sélectionne le texte ci-dessous.', fallback: text });
  };
  const onShare = async () => {
    const url = shareUrl();
    const ok = await copyText(url);
    setFeedback(ok ? { kind: 'ok', text: 'Lien copié' } : { kind: 'fail', text: 'Copie impossible : sélectionne le lien ci-dessous.', fallback: url });
  };

  const reset = () => {
    setA(def.defaults);
    setB(null);
    setEditing('A');
    setInvalid({});
    setLinkIssue(null);
    setFromLink(false);
  };

  const Inputs = def.Inputs;
  const Results = def.Results;
  const Actions = def.Actions;
  const headingId = `${uid}-title`;

  return (
    <section className="panel overflow-hidden" aria-labelledby={headingId} data-tool={def.meta.id}>
      {/* En-tête */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 md:px-6">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>
          <ToolGlyph icon={def.meta.icon} size={20} />
        </span>
        <div className="min-w-0 flex-1 basis-[12rem]">
          <h2 id={headingId} className="h3 m-0">
            {def.meta.title}
          </h2>
          <p className="meta m-0">
            Fiche {def.meta.sheetId} · Référentiel {rs.label}
            <span className="hidden md:inline"> · {def.meta.benefit}</span>
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button type="button" className="btn btn-sm" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />
            Réinitialiser
          </button>
          {context === 'sheet' ? (
            <a className="btn btn-sm btn-ghost" href={toolLink}>
              <ExternalLink size={15} aria-hidden="true" />
              Page dédiée
            </a>
          ) : sheetLink ? (
            <a className="btn btn-sm btn-ghost" href={sheetLink}>
              <BookOpen size={15} aria-hidden="true" />
              Comprendre ce calcul
            </a>
          ) : null}
        </div>
      </div>

      {linkIssue ? (
        <div className="px-4 pt-4 md:px-6">
          <Notice tone="warning" title="Lien partagé">
            {linkIssue} Les valeurs d’exemple sont affichées.{' '}
            <button type="button" className="underline" onClick={reset}>
              Repartir des valeurs initiales
            </button>
          </Notice>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)]">
        {/* Paramètres */}
        <div className="border-line px-4 py-5 md:px-6 lg:border-r" aria-label="Paramètres">
          {b ? (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="seg" role="tablist" aria-label="Scénario modifié">
                {(['A', 'B'] as const).map((s) => (
                  <button key={s} type="button" role="tab" aria-selected={editing === s} onClick={() => setEditing(s)}>
                    Scénario {s}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setA(b); setB(a); }} title="Échanger A et B">
                <ArrowLeftRight size={15} aria-hidden="true" />
                Échanger
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setB(null); setEditing('A'); }}>
                <Trash2 size={15} aria-hidden="true" />
                Supprimer B
              </button>
            </div>
          ) : (
            <p className="meta mb-4">
              <span className="tag mr-2" style={{ color: 'var(--info)' }}>
                {fromLink ? 'Lien partagé' : 'Exemple'}
              </span>
              {fromLink ? 'Valeurs chargées depuis le lien.' : def.exampleNote}
            </p>
          )}
          <FormContext.Provider value={formCtx}>
            <div key={editing} className="flex flex-col gap-5">
              <Inputs value={current} onChange={setCurrent} />
            </div>
          </FormContext.Provider>
        </div>

        {/* Résultats */}
        <div className="flex min-w-0 flex-col gap-4 px-4 py-5 md:px-6" aria-label="Résultats">
          {b ? (
            <ComparisonTable metricsA={metricsA} metricsB={metricsB} diffs={diffs} okA={calcA.ok} okB={Boolean(calcB?.ok)} />
          ) : null}

          {pendingInvalid ? (
            <Notice tone="warning" title="Résultat non actualisé">
              Une saisie est incomplète ou invalide : les résultats ci-dessous correspondent aux dernières valeurs valides.
            </Notice>
          ) : null}

          <div style={{ opacity: pendingInvalid ? 0.55 : 1, transition: 'opacity 150ms' }}>
            {calcCurrent.ok ? (
              <div className="flex flex-col gap-4">
                {b ? <div className="micro text-muted">Détail du scénario {editing}</div> : null}
                <Results r={calcCurrent.value} input={current} />
                <FormulaDisclosure formula={def.formula} assumptions={calcCurrent.value.assumptions} warnings={calcCurrent.value.warnings} />
              </div>
            ) : (
              <Notice tone="danger" title="Calcul impossible avec ces entrées">
                <ul className="m-0 list-disc pl-4">
                  {calcCurrent.errors.map((e) => (
                    <li key={e.message}>{e.message}</li>
                  ))}
                </ul>
              </Notice>
            )}
          </div>

          {/* Actions réelles */}
          <div className="no-print flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {!b ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setB(structuredClone(a)); setEditing('B'); }}>
                <GitCompareArrows size={15} aria-hidden="true" />
                Comparer
              </button>
            ) : null}
            <button type="button" className="btn btn-sm" onClick={onCopy} disabled={!calcA.ok}>
              <Copy size={15} aria-hidden="true" />
              Copier le résultat
            </button>
            <button type="button" className="btn btn-sm" onClick={onShare}>
              <Share2 size={15} aria-hidden="true" />
              Partager le lien
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => window.print()}>
              <Printer size={15} aria-hidden="true" />
              Imprimer
            </button>
            {Actions && calcA.ok ? <Actions r={calcA.value.result} input={a} /> : null}
            <span className="meta ml-auto inline-flex items-center gap-1" aria-live="polite">
              {feedback?.kind === 'ok' ? (
                <>
                  <Check size={14} aria-hidden="true" style={{ color: 'var(--positive)' }} />
                  {feedback.text}
                </>
              ) : null}
            </span>
          </div>
          {feedback?.kind === 'fail' ? (
            <div className="flex flex-col gap-2">
              <Notice tone="warning">{feedback.text}</Notice>
              <textarea className="field h-28 py-2 font-mono text-[12px]" readOnly value={feedback.fallback} onFocus={(e) => e.currentTarget.select()} aria-label="Texte à copier" />
            </div>
          ) : null}
        </div>
      </div>

      {/* Pied : statut, sources, version */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-[12.5px] md:px-6" style={{ background: 'var(--surface-input)' }}>
        {calcA.ok ? (
          <span title={STATUS_LABEL[calcA.value.status].help}>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: STATUS_LABEL[calcA.value.status].color }} aria-hidden="true" />
            <strong>{STATUS_LABEL[calcA.value.status].label}</strong>
            <span className="text-muted"> — {STATUS_LABEL[calcA.value.status].help}</span>
          </span>
        ) : (
          <span className="text-muted">Aucun résultat : entrées à corriger.</span>
        )}
        <span className="text-muted">
          Sources :{' '}
          {(calcA.ok ? calcA.value.sourceIds : []).map((id, k, arr) => (
            <span key={id}>
              <a href={SOURCES[id].url} className="underline underline-offset-2" rel="noopener noreferrer">
                {SOURCES[id].title}
              </a>
              {k < arr.length - 1 ? ', ' : ''}
            </span>
          ))}
        </span>
        <span className="text-muted">Version {rs.gameVersion}</span>
      </div>
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
    </section>
  );
}

function ComparisonTable({
  metricsA, metricsB, diffs, okA, okB,
}: {
  metricsA: CompareMetric[] | null;
  metricsB: CompareMetric[] | null;
  diffs: string[];
  okA: boolean;
  okB: boolean;
}) {
  const rows = metricsA ?? metricsB ?? [];
  return (
    <div className="rounded-xl border border-line" style={{ background: 'var(--surface-input)' }} data-testid="comparison">
      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <div className="label">Comparaison des scénarios</div>
        <div className="meta">Écart = B − A</div>
      </div>
      <div className="scroll-x">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">Résultat</th>
              <th scope="col" className="n">A</th>
              <th scope="col" className="n">B</th>
              <th scope="col" className="n">Écart B − A</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const ma = metricsA?.find((x) => x.id === m.id);
              const mb = metricsB?.find((x) => x.id === m.id);
              const va = okA && ma ? ma.value : null;
              const vb = okB && mb ? mb.value : null;
              const fmt = (v: number | null) => (v === null ? '—' : m.format(v));
              let delta: string = '—';
              let word = '';
              let rel = '';
              if (va !== null && vb !== null) {
                const d = vb - va;
                delta = d === 0 ? '0' : (d > 0 ? '+' : '−') + m.format(Math.abs(d));
                word = deltaWord(m.kind, d);
                if (va !== 0 && d !== 0) rel = `${d > 0 ? '+' : '−'}${fmtNum(Math.abs((d / va) * 100), 1)} %`;
              }
              return (
                <tr key={m.id}>
                  <th scope="row" className="font-medium" style={{ color: 'var(--text)', fontSize: 13.5, whiteSpace: 'normal' }}>
                    {m.label}
                    {m.unit ? <span className="meta ml-1">({m.unit})</span> : null}
                  </th>
                  <td className="n">{fmt(va)}</td>
                  <td className="n">{fmt(vb)}</td>
                  <td className="n">
                    <span className="font-semibold">{delta}</span>
                    {rel ? <span className="meta ml-1">{rel}</span> : null}
                    {word ? <div className="meta">{word}</div> : null}
                  </td>
                </tr>
              );
            })}
            <tr>
              <th scope="row" className="font-medium" style={{ color: 'var(--text)', fontSize: 13.5, whiteSpace: 'normal' }}>
                Hypothèses
              </th>
              <td colSpan={3} className="text-[13px]">
                {diffs.length === 0 ? 'Scénarios identiques : modifie B pour comparer.' : `Identiques hors : ${diffs.join(', ')}.`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {!okA || !okB ? (
        <div className="px-3 pb-3">
          <Notice tone="warning">Un scénario est invalide : aucun écart n’est calculé pour lui.</Notice>
        </div>
      ) : null}
    </div>
  );
}
