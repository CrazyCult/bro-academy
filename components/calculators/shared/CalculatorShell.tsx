'use client';

import { tr } from '@/lib/tr';
import { t } from '@/messages';
import { useLocale } from '@/components/i18n/LocaleProvider';
import { getRenderLocale } from '@/lib/i18n';
import { ArrowLeftRight, ArrowRight, BookOpen, Check, Copy, ExternalLink, GitCompareArrows, Printer, RotateCcw, Share2, Trash2, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { getSheetById, sheetHref } from '@/lib/catalog';
import type { CardPanel, CardSpec } from '@/lib/export/card';
import { fmtNum } from '@/lib/formatting';
import { saveProfile, type SavedScenario } from '@/lib/local/store';
import { useProfile } from '@/lib/local/useLocal';
import { activeRuleset as rs, SUPERSEDED } from '@/lib/rules/registry';
import { SOURCES } from '@/lib/rules/sources';
import type { CalcResult } from '@/lib/rules/types';
import { SCENARIO_VERSION, decodeScenario, encodeScenario, scenarioHref } from '@/lib/scenario';
import { getTool, toolHref } from '@/lib/tools/registry';
import { ExportPngButton } from '@/components/ui/ExportDialog';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { ToolGlyph } from '@/components/ui/icons';
import { FormContext, errorsByField } from './context';
import { FormulaDisclosure, Notice } from './results';
import { ScenarioMenu } from './ScenarioMenu';
import type { CompareMetric, ToolDef } from './types';

type Props<I, R> = {
  def: ToolDef<I, R>;
  /** Intégré dans une fiche (lien vers la page dédiée) ou page indépendante (lien vers la fiche). */
  context: 'sheet' | 'standalone';
  /** Seul l'outil actif écrit le scénario dans l'URL. */
  syncUrl: boolean;
};

/** Langue de l'interface : le français seul est publié ; les chaînes passent déjà par le dictionnaire. */

const statusLabels = (): Record<CalcResult<unknown>['status'], { label: string; help: string; color: string }> => ({
  'exact-model': { label: t(getRenderLocale(), 'status.exact'), help: t(getRenderLocale(), 'status.exact.help'), color: 'var(--positive)' },
  estimate: { label: t(getRenderLocale(), 'status.estimate'), help: t(getRenderLocale(), 'status.estimate.help'), color: 'var(--warning)' },
  unavailable: { label: t(getRenderLocale(), 'status.unavailable'), help: t(getRenderLocale(), 'status.unavailable.help'), color: 'var(--muted)' },
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? '';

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
      return d > 0 ? tr('plus cher') : tr('moins cher');
    case 'time':
      return d > 0 ? tr('plus long') : tr('plus court');
    case 'gain':
      return d > 0 ? tr('gain supérieur') : tr('gain inférieur');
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
  return new Intl.DateTimeFormat(getRenderLocale() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
}

function fmtMetric(m: CompareMetric): string {
  return m.value === null ? '—' : `${m.format(m.value)}${m.unit ? ` ${tr(m.unit)}` : ''}`;
}

/** Noms d'exemple (lignes, groupes, partis) traduits dans la langue de la page ; les autres valeurs restent intactes. */
function localizeExample<T>(v: T): T {
  if (getRenderLocale() === 'fr') return v;
  const walk = (x: unknown, key?: string): unknown => {
    if (typeof x === 'string') return key === 'label' || key === 'name' ? tr(x) : x;
    if (Array.isArray(x)) return x.map((y) => walk(y));
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y, k)]));
    return x;
  };
  return walk(v) as T;
}

export function CalculatorShell<I, R>({ def, context, syncUrl }: Props<I, R>) {
  const locale = useLocale();
  const uid = useId().replace(/[:«»]/g, '');
  const defaults = useMemo(() => localizeExample(def.defaults), [def.defaults]);
  const [a, setA] = useState<I>(defaults);
  const [b, setB] = useState<I | null>(null);
  const [editing, setEditing] = useState<'A' | 'B'>('A');
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const [linkIssue, setLinkIssue] = useState<string | null>(null);
  const [origin, setOrigin] = useState<'example' | 'link' | 'saved' | 'profile'>('example');
  const [received, setReceived] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'fail'; text: string; fallback?: string } | null>(null);
  const [announce, setAnnounce] = useState('');
  const [inputsKey, setInputsKey] = useState(0);
  const loaded = useRef(false);
  /** Scénario reçu par l'URL à l'ouverture (null tant que l'URL n'a pas été lue). */
  const initialLink = useRef<boolean | null>(syncUrl ? null : false);
  const autoProfiled = useRef(false);
  const sheet = getSheetById(def.meta.sheetId);
  const profile = useProfile();

  // Lecture du scénario partagé (?s=) au montage. Un scénario partagé l'emporte sur le profil local.
  useEffect(() => {
    if (!syncUrl || loaded.current) return;
    loaded.current = true;
    const params = new URLSearchParams(window.location.search);
    const s = params.get('s');
    initialLink.current = Boolean(s);
    if (!s) return;
    const res = decodeScenario<I>(s, def.meta.id, def.schema);
    /* eslint-disable react-hooks/set-state-in-effect -- import unique d'un scénario partagé depuis l'URL */
    if (!res.ok) {
      if (res.reason !== t(getRenderLocale(), 'shell.otherTool')) setLinkIssue(res.reason);
      return;
    }
    setA(res.a);
    setB(res.b);
    setOrigin('link');
    const from = params.get('de');
    if (from) setReceived(getTool(from)?.title ?? null);
    if (res.rulesetId && res.rulesetId !== rs.id && SUPERSEDED[res.rulesetId] !== rs.id) setLinkIssue(`${tr('Lien créé avec le référentiel')} ${res.rulesetId} : ${tr('recalculé avec')} ${rs.label}.`);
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
      url.searchParams.delete('de');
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

  useEffect(() => {
    if (!calcCurrent.ok) return;
    const t = setTimeout(() => setAnnounce(tr(def.summary(calcCurrent.value.result, current))), 900);
    return () => clearTimeout(t);
  }, [calcCurrent, current, def]);

  useEffect(() => {
    if (!feedback || feedback.kind === 'fail') return;
    const t = setTimeout(() => setFeedback(null), 3200);
    return () => clearTimeout(t);
  }, [feedback]);

  const shareUrl = () => `${window.location.origin}${toolHref(def.meta.id, locale)}?s=${encoded}`;
  const sheetLink = sheet ? `${sheetHref(sheet, locale)}?outil=${def.meta.id}&s=${encoded}#simuler` : null;
  const toolLink = `${toolHref(def.meta.id, locale)}?s=${encoded}`;

  const metricsA = calcA.ok ? def.compare(calcA.value.result, a) : null;
  const metricsB = calcB && calcB.ok && b ? def.compare(calcB.value.result, b) : null;
  const diffs = useMemo(() => {
    if (!b) return [];
    const fa = flatten(a);
    const fb = flatten(b);
    return Object.keys({ ...fa, ...fb })
      .filter((k) => fa[k] !== fb[k])
      .map((k) => tr(def.labels[k] ?? k));
  }, [a, b, def.labels]);

  /** Résumé d'entrées : texte propre à l'outil en français ; en anglais, champs nommés par def.labels. */
  const inputsText = (inp: I, fallback: string): string => {
    if (getRenderLocale() === 'fr') return fallback;
    const f = flatten(inp);
    const parts = Object.entries(f)
      .filter(([k, v]) => def.labels[k] && v !== 'null' && v !== undefined)
      .slice(0, 14)
      .map(([k, v]) => {
        const raw = JSON.parse(v) as unknown;
        const val = typeof raw === 'boolean' ? (raw ? 'yes' : 'no') : typeof raw === 'number' ? raw.toLocaleString('en-GB') : tr(String(raw));
        return `${tr(def.labels[k] ?? k)} ${val}`;
      });
    return parts.join(', ') || fallback;
  };
  const outputsText = (fallback: string): string =>
    getRenderLocale() === 'fr' || !metricsA ? fallback : metricsA.map((m) => `${tr(m.label)} ${fmtMetric(m)}`).join(' ; ');

  const buildCopy = () => {
    const lines = [`BRO Academy · ${tr(def.meta.title)} (${tr('Fiche')} ${def.meta.sheetId}) · ${tr('Référentiel')} ${rs.label} · ${todayFr()}`];
    if (b && metricsA && metricsB) {
      lines.push(tr('Comparaison de scénarios :'));
      for (const m of metricsA) {
        const mb = metricsB.find((x) => x.id === m.id);
        lines.push(`• ${tr(m.label)} : A ${fmtMetric(m)} | B ${mb ? fmtMetric(mb) : '—'}`);
      }
      lines.push(`${tr('Différences d’entrée :')} ${diffs.join(', ') || tr('aucune')}`);
    } else if (calcA.ok) {
      const c = def.copy(calcA.value.result, a);
      lines.push(`${tr('Entrées :')} ${inputsText(a, c.inputs)}`, `${tr('Résultats :')} ${outputsText(c.outputs)}`, `${tr('Hypothèses :')} ${calcA.value.assumptions.map((x) => tr(x)).join(' ')}`);
    }
    lines.push(`${tr('Lien :')} ${shareUrl()}`);
    return lines.join('\n');
  };

  const buildCard = (): CardSpec => {
    const panels: CardPanel[] = [];
    if (b && metricsA && metricsB) {
      panels.push({ title: t(getRenderLocale(), 'shell.scenarioA'), rows: metricsA.map((m) => ({ label: tr(m.label), value: fmtMetric(m) })) });
      panels.push({ title: t(getRenderLocale(), 'shell.scenarioB'), rows: metricsB.map((m) => ({ label: tr(m.label), value: fmtMetric(m) })) });
      panels.push({ title: t(getRenderLocale(), 'shell.inputDiff'), text: [diffs.join(', ') || tr('aucune')] });
    } else if (calcA.ok) {
      const c = def.copy(calcA.value.result, a);
      panels.push({ title: t(getRenderLocale(), 'shell.inputs'), text: [inputsText(a, c.inputs)] });
      panels.push({ title: t(getRenderLocale(), 'shell.results'), rows: (metricsA ?? []).map((m) => ({ label: tr(m.label), value: fmtMetric(m) })) });
      panels.push({ title: t(getRenderLocale(), 'shell.assumptions'), text: calcA.value.assumptions.slice(0, 4).map((x) => tr(x)) });
    }
    return {
      sheetLabel: `${tr('FICHE')} ${def.meta.sheetId}`,
      version: rs.label,
      kicker: tr('Résultat de calculateur'),
      title: tr(def.meta.title),
      subtitle: `${statusLabels()[calcA.ok ? calcA.value.status : 'unavailable'].label} · ${todayFr()}`,
      panels,
      sources: (calcA.ok ? calcA.value.sourceIds : []).map((id) => SOURCES[id].title).join(', ') + ' — Parlamentum Book',
      url: (SITE || window.location.origin).replace(/^https?:\/\//, '') + toolHref(def.meta.id, locale),
    };
  };

  const onCopy = async () => {
    const text = buildCopy();
    const ok = await copyText(text);
    setFeedback(ok ? { kind: 'ok', text: t(getRenderLocale(), 'shell.copied') } : { kind: 'fail', text: t(getRenderLocale(), 'shell.copyFailed'), fallback: text });
  };
  const onShare = async () => {
    const url = shareUrl();
    const ok = await copyText(url);
    setFeedback(ok ? { kind: 'ok', text: t(getRenderLocale(), 'shell.linkCopied') } : { kind: 'fail', text: t(getRenderLocale(), 'shell.linkCopyFailed'), fallback: url });
  };

  const resetUi = () => {
    setInvalid({});
    setInputsKey((k) => k + 1);
  };

  const reset = () => {
    setA(defaults);
    setB(null);
    setEditing('A');
    setLinkIssue(null);
    setOrigin('example');
    setReceived(null);
    resetUi();
  };

  // Profil local chargé à l'ouverture (une seule fois), sauf si un scénario arrive par l'URL : le lien l'emporte.
  useEffect(() => {
    if (autoProfiled.current || !profile || !def.profile || initialLink.current === null) return;
    autoProfiled.current = true;
    if (initialLink.current) return;
    const { next, changed } = def.profile(profile, a);
    if (!changed.length) return;
    /* eslint-disable react-hooks/set-state-in-effect -- préremplissage unique depuis le profil local */
    setA(next);
    setOrigin('profile');
    resetUi();
    setFeedback({ kind: 'ok', text: `${tr('Profil chargé')} : ${changed.map((c) => tr(c)).join(', ')}` });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [profile, def, a]);

  const applyProfile = () => {
    if (!profile || !def.profile) return;
    const { next, changed } = def.profile(profile, current);
    setCurrent(next);
    resetUi();
    if (editing === 'A' && !b) setOrigin('profile');
    setFeedback({ kind: 'ok', text: changed.length ? `${tr('Profil appliqué au scénario')} ${editing} : ${changed.map((c) => tr(c)).join(', ')}` : t(getRenderLocale(), 'shell.profileNoChange') });
  };

  // Sans profil : si l'outil a un niveau et une Force, on propose de les mémoriser d'un clic.
  const cur = current as Record<string, unknown>;
  const memo = typeof cur.level === 'number' && Number.isInteger(cur.level) && cur.level >= 1 && typeof cur.strength === 'number' && Number.isInteger(cur.strength) && cur.strength >= 0
    ? { level: cur.level, strength: cur.strength }
    : null;
  const rememberProfile = () => {
    if (!memo) return;
    const ok = saveProfile({ level: memo.level, strength: memo.strength, education: null, economy: null, premium: cur.premium === true, gold: null, updatedAt: new Date().toISOString() });
    setFeedback(ok
      ? { kind: 'ok', text: tr('Profil enregistré : niveau et Force seront remplis automatiquement dans les calculateurs.') }
      : { kind: 'fail', text: tr('Stockage local indisponible : profil non enregistré.') });
  };

  const loadSaved = (s: SavedScenario): string | null => {
    const pa = def.schema.safeParse(s.a);
    const pb = s.b === undefined ? null : def.schema.safeParse(s.b);
    if (!pa.success || (pb && !pb.success)) return tr('Scénario illisible : il a été enregistré avec une version différente de l’outil.');
    setA(pa.data);
    setB(pb && pb.success ? pb.data : null);
    setEditing('A');
    setOrigin('saved');
    setLinkIssue(s.rulesetId !== rs.id && SUPERSEDED[s.rulesetId] !== rs.id ? `${tr('Scénario enregistré avec le référentiel')} ${s.rulesetId} : ${tr('recalculé avec')} ${rs.label}.` : null);
    resetUi();
    return null;
  };

  const Inputs = def.Inputs;
  const Results = def.Results;
  const Actions = def.Actions;
  const headingId = `${uid}-title`;
  const originLabel = { example: tr('Exemple'), link: received ? `${tr('Reçu de')} ${tr(received)}` : tr('Lien partagé'), saved: tr('Scénario enregistré'), profile: tr('Mon profil') }[origin];
  const originText = {
    example: tr(def.exampleNote),
    link: received ? tr('Valeurs transmises par l’autre outil : vérifie-les avant de conclure.') : t(getRenderLocale(), 'shell.loadedFromLink'),
    saved: t(getRenderLocale(), 'shell.loadedLocal'),
    profile: tr('Champs pertinents remplis depuis ton profil local ; les autres restent ceux de l’exemple.'),
  }[origin];

  const transfers = calcA.ok
    ? (def.transfers ?? [])
        .map((t) => ({ t, tool: getTool(t.to), payload: t.build(calcA.value.result, a) }))
        .filter((x): x is typeof x & { tool: NonNullable<typeof x.tool> } => Boolean(x.tool) && x.payload !== null)
    : [];

  return (
    <section className="panel overflow-hidden" aria-labelledby={headingId} data-tool={def.meta.id}>
      {/* En-tête */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 md:px-6">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>
          <ToolGlyph icon={def.meta.icon} size={20} />
        </span>
        <div className="min-w-0 flex-1 basis-[12rem]">
          <h2 id={headingId} className="h3 m-0">
            {tr(def.meta.title)}
          </h2>
          <p className="meta m-0">
            {tr('Fiche')} {def.meta.sheetId} · {tr('Référentiel')} {rs.label}
            <span className="hidden md:inline"> · {tr(def.meta.benefit)}</span>
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <FavoriteButton kind="tool" id={def.meta.id} label={tr(def.meta.title)} />
          {def.profile ? (
            profile ? (
              <button type="button" className="btn btn-sm" onClick={applyProfile} title={tr("Remplit les champs pertinents du scénario affiché avec ton profil local")}>
                <UserRound size={15} aria-hidden="true" />
                {tr("Utiliser mon profil")}
              </button>
            ) : memo ? (
              <button type="button" className="btn btn-sm" onClick={rememberProfile} data-testid="remember-profile" title={tr("Aucun profil enregistré dans ce navigateur")}>
                <UserRound size={15} aria-hidden="true" />
                {tr("Enregistrer niveau et Force comme profil")}
              </button>
            ) : (
              <Link className="btn btn-sm btn-ghost" href={`/${locale}/profil/`} title={tr("Aucun profil enregistré dans ce navigateur")}>
                <UserRound size={15} aria-hidden="true" />
                {tr("Créer mon profil")}
              </Link>
            )
          ) : null}
          <button type="button" className="btn btn-sm" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />
            {tr("Réinitialiser")}
          </button>
          {context === 'sheet' ? (
            <a className="btn btn-sm btn-ghost" href={toolLink}>
              <ExternalLink size={15} aria-hidden="true" />
              {tr("Page dédiée")}
            </a>
          ) : sheetLink ? (
            <a className="btn btn-sm btn-ghost" href={sheetLink}>
              <BookOpen size={15} aria-hidden="true" />
              {tr("Comprendre ce calcul")}
            </a>
          ) : null}
        </div>
      </div>

      {linkIssue ? (
        <div className="px-4 pt-4 md:px-6">
          <Notice tone="warning" title={tr("Scénario chargé")}>
            {linkIssue}{' '}
            <button type="button" className="underline" onClick={reset}>
              {tr("Repartir des valeurs initiales")}
            </button>
          </Notice>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)]">
        {/* Paramètres */}
        <div className="border-line px-4 py-5 md:px-6 lg:border-r" aria-label={tr("Paramètres")}>
          {b ? (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="seg" role="tablist" aria-label={tr("Scénario modifié")}>
                {(['A', 'B'] as const).map((s) => (
                  <button key={s} type="button" role="tab" aria-selected={editing === s} onClick={() => setEditing(s)}>
                    {tr("Scénario")} {s}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setA(b); setB(a); resetUi(); }} title={tr("Échanger A et B")}>
                <ArrowLeftRight size={15} aria-hidden="true" />
                {tr("Échanger")}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setB(null); setEditing('A'); resetUi(); }}>
                <Trash2 size={15} aria-hidden="true" />
                {tr("Supprimer B")}
              </button>
            </div>
          ) : (
            <p className="meta mb-4">
              <span className="tag mr-2" style={{ color: 'var(--info)' }}>{originLabel}</span>
              {originText}
            </p>
          )}
          <FormContext.Provider value={formCtx}>
            <div key={`${editing}-${inputsKey}`} className="flex flex-col gap-5">
              <Inputs value={current} onChange={setCurrent} />
            </div>
          </FormContext.Provider>
          {calcCurrent.ok ? (
            <p className="mt-5 mb-0 rounded-lg border border-line px-3 py-2 text-[14px] font-semibold lg:hidden" aria-hidden="true">
              <span className="meta mr-1 font-normal">{tr("Résultat :")}</span>
              {tr(def.summary(calcCurrent.value.result, current))}
            </p>
          ) : null}
        </div>

        {/* Résultats */}
        <div className="flex min-w-0 flex-col gap-4 px-4 py-5 md:px-6" aria-label={tr("Résultats")}>
          {b ? <ComparisonTable metricsA={metricsA} metricsB={metricsB} diffs={diffs} okA={calcA.ok} okB={Boolean(calcB?.ok)} /> : null}

          {pendingInvalid ? (
            <Notice tone="warning" title={tr("Résultat non actualisé")}>
              {tr("Une saisie est incomplète ou invalide : les résultats ci-dessous correspondent aux dernières valeurs valides.")}
            </Notice>
          ) : null}

          <div style={{ opacity: pendingInvalid ? 0.55 : 1, transition: 'opacity 150ms' }}>
            {calcCurrent.ok ? (
              <div className="flex flex-col gap-4">
                {b ? <div className="micro text-muted">{tr("Détail du scénario ")}{editing}</div> : null}
                <Results r={calcCurrent.value} input={current} />
                <FormulaDisclosure formula={def.formula} assumptions={calcCurrent.value.assumptions} warnings={calcCurrent.value.warnings} />
              </div>
            ) : (
              <Notice tone="danger" title={tr("Calcul impossible avec ces entrées")}>
                <ul className="m-0 list-disc pl-4">
                  {calcCurrent.errors.map((e) => (
                    <li key={e.message}>{e.message}</li>
                  ))}
                </ul>
              </Notice>
            )}
          </div>

          {/* Transferts explicites vers d'autres outils */}
          {transfers.length ? (
            <div className="no-print rounded-xl border border-line p-3" style={{ background: 'var(--surface-input)' }}>
              <div className="label mb-2">{t(getRenderLocale(), 'shell.transfers')}</div>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {transfers.map(({ t, tool, payload }) => (
                  <li key={t.to + t.label}>
                    <a
                      className="flex items-center gap-3 rounded-lg px-2 py-1.5 no-underline hover:bg-raised"
                      href={`${scenarioHref(toolHref(tool.id, locale), tool.id, rs.id, payload)}&de=${def.meta.id}`}
                    >
                      <ToolGlyph icon={tool.icon} size={16} className="flex-none text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold">{tr(t.label)}</span>
                        <span className="meta block">{tr(t.hint)}</span>
                      </span>
                      <ArrowRight size={15} aria-hidden="true" className="flex-none text-muted" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Actions réelles */}
          <div className="no-print flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {!b ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => { setB(structuredClone(a)); setEditing('B'); }}>
                <GitCompareArrows size={15} aria-hidden="true" />
                {tr("Comparer")}
              </button>
            ) : null}
            <button type="button" className="btn btn-sm" onClick={onCopy} disabled={!calcA.ok}>
              <Copy size={15} aria-hidden="true" />
              {tr("Copier le résultat")}
            </button>
            <button type="button" className="btn btn-sm" onClick={onShare}>
              <Share2 size={15} aria-hidden="true" />
              {tr("Partager le lien")}
            </button>
            {calcA.ok ? <ExportPngButton build={buildCard} /> : null}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => window.print()}>
              <Printer size={15} aria-hidden="true" />
              {tr("Imprimer")}
            </button>
            {Actions && calcA.ok ? <Actions r={calcA.value.result} input={a} /> : null}
          </div>
          <div className="no-print">
            <ScenarioMenu toolId={def.meta.id} rulesetId={rs.id} a={a} b={b} onLoad={loadSaved} />
          </div>
          <div className="meta inline-flex min-h-[17px] items-center gap-1" aria-live="polite">
            {feedback?.kind === 'ok' ? (
              <>
                <Check size={14} aria-hidden="true" style={{ color: 'var(--positive)' }} />
                {feedback.text}
              </>
            ) : null}
          </div>
          {feedback?.kind === 'fail' ? (
            <div className="flex flex-col gap-2">
              <Notice tone="warning">{feedback.text}</Notice>
              <textarea className="field h-28 py-2 font-mono text-[12px]" readOnly value={feedback.fallback} onFocus={(e) => e.currentTarget.select()} aria-label={tr("Texte à copier")} />
            </div>
          ) : null}
        </div>
      </div>

      {/* Pied : statut, sources, version */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-[12.5px] md:px-6" style={{ background: 'var(--surface-input)' }}>
        {calcA.ok ? (
          <span title={statusLabels()[calcA.value.status].help}>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: statusLabels()[calcA.value.status].color }} aria-hidden="true" />
            <strong>{statusLabels()[calcA.value.status].label}</strong>
            <span className="text-muted"> — {statusLabels()[calcA.value.status].help}</span>
          </span>
        ) : (
          <span className="text-muted">{t(getRenderLocale(), 'shell.noResult')}</span>
        )}
        <span className="text-muted">
          {tr('Sources :')}{' '}
          {(calcA.ok ? calcA.value.sourceIds : []).map((id, k, arr) => (
            <span key={id}>
              <a href={SOURCES[id].url} className="underline underline-offset-2" rel="noopener noreferrer">
                {SOURCES[id].title}
              </a>
              {k < arr.length - 1 ? ', ' : ''}
            </span>
          ))}
        </span>
        <span className="text-muted">{tr("Version ")}{tr(rs.gameVersion)}</span>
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
        <div className="label">{t(getRenderLocale(), 'shell.compareTitle')}</div>
        <div className="meta">{tr("Écart = B − A")}</div>
      </div>
      <div className="scroll-x">
        <table className="tbl">
          <thead>
            <tr>
              <th scope="col">{tr("Résultat")}</th>
              <th scope="col" className="n">{tr("A")}</th>
              <th scope="col" className="n">{tr("B")}</th>
              <th scope="col" className="n">{tr("Écart B − A")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const ma = metricsA?.find((x) => x.id === m.id);
              const mb = metricsB?.find((x) => x.id === m.id);
              const va = okA && ma ? ma.value : null;
              const vb = okB && mb ? mb.value : null;
              const fmt = (v: number | null) => (v === null ? '—' : m.format(v));
              let delta = '—';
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
                    {tr(m.label)}
                    {m.unit ? <span className="meta ml-1">({tr(m.unit)})</span> : null}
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
                {tr("Hypothèses")}
              </th>
              <td colSpan={3} className="text-[13px]">
                {diffs.length === 0 ? t(getRenderLocale(), 'shell.identical') : `${tr('Identiques hors :')} ${diffs.join(', ')}.`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {!okA || !okB ? (
        <div className="px-3 pb-3">
          <Notice tone="warning">{tr("Un scénario est invalide : aucun écart n’est calculé pour lui.")}</Notice>
        </div>
      ) : null}
    </div>
  );
}
