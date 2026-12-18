'use client';

import { z } from 'zod';
import { fmtNum, fmtPct } from '@/lib/formatting';
import { COMPONENT_LABELS, COMPONENT_ORDER, PRODUCT_LABELS, itemLabel, type ProductKind } from '@/lib/formulas/recipes';
import { MARGIN_PRESETS, wages, type ObservedBasis, type SaleMarket, type Status, type WageInput, type WagePay, type WageResult, type WageSource } from '@/lib/formulas/wages';
import { MATERIAL_LABELS, MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { pick, tr } from '@/lib/tr';
import { CalculatorShell } from '../shared/CalculatorShell';
import { CopyBlock } from '../shared/CopyBlock';
import { AdvancedOptions, InputSection, NumericField, Segmented, SelectField, TextField, ToggleField } from '../shared/fields';
import { Disclosure, MetricGrid, Notice, ResultBreakdown, ResultMetric, type Tone } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { WAGE_DEFAULTS, profitFrom } from '../shared-defaults';

type R = WageResult;
const KINDS: ProductKind[] = ['raw', 'food', 'weapon', 'ticket', 'component', 'ship', 'drone'];
const worker = z.object({ label: z.string(), level: z.number(), economy: z.number(), education: z.number() });
const D = WAGE_DEFAULTS;

const schema: z.ZodType<WageInput> = z.object({
  kind: z.enum(['raw', 'food', 'weapon', 'ticket', 'component', 'ship', 'drone']).default(D.kind),
  tier: z.number().default(D.tier),
  raw: z.enum(['grain', 'cotton', 'wood', 'iron', 'coal', 'copper', 'oil']).default(D.raw),
  component: z.enum(['construction', 'fuel', 'electronics']).default(D.component),
  companyLevel: z.number().default(D.companyLevel),
  source: z.enum(['engine', 'observed']).default(D.source),
  observedBasis: z.enum(['per10', 'per100', 'shift']).default(D.observedBasis),
  observedUnits: z.number().nullable().default(D.observedUnits),
  level: z.number().default(D.level),
  economy: z.number().default(D.economy),
  education: z.number().default(D.education),
  ownResource: z.boolean().default(D.ownResource),
  resourceBonus: z.number().default(D.resourceBonus),
  industry: z.number().default(D.industry),
  electricity: z.number().default(D.electricity),
  crown: z.number().default(D.crown),
  socialism: z.boolean().default(D.socialism),
  workshopLevel: z.number().default(D.workshopLevel),
  crowd: z.number().default(D.crowd),
  pioneer: z.number().default(D.pioneer),
  capitalLost: z.boolean().default(D.capitalLost),
  premium: z.boolean().default(D.premium),
  energyBefore: z.number().default(D.energyBefore),
  energy: z.number().default(D.energy),
  shiftsPerDay: z.number().default(D.shiftsPerDay),
  workers: z.number().default(D.workers),
  priceCurrency: z.enum(['gold', 'local']).default(D.priceCurrency),
  sellPrice: z.number().nullable().default(D.sellPrice),
  inputPrices: (z.record(z.string(), z.number().nullable()) as z.ZodType<WageInput['inputPrices']>).default({}),
  fixedPerShift: z.number().default(D.fixedPerShift),
  fixedPerDay: z.number().default(D.fixedPerDay),
  market: z.enum(['local', 'global', 'contract']).default(D.market),
  saleTax: z.number().default(D.saleTax),
  productionTax: z.number().default(D.productionTax),
  fx: z.number().nullable().default(D.fx),
  incomeTax: z.number().default(D.incomeTax),
  margin: z.number().default(D.margin),
  pay: z.enum(['wage', 'share', 'compare']).default(D.pay),
  wageBase: z.number().default(D.wageBase),
  wageMultiplier: z.number().default(D.wageMultiplier),
  share: z.number().default(D.share),
  profiles: z.array(worker).max(5).default(D.profiles),
  sensPrices: z.array(z.number().nullable()).max(5).default(D.sensPrices),
}) as z.ZodType<WageInput>;

function inputKeys(i: WageInput): string[] {
  if (i.kind === 'raw') return [];
  if (i.kind === 'food') return ['grain'];
  if (i.kind === 'weapon') return ['iron'];
  if (i.kind === 'ticket') return ['oil'];
  if (i.kind === 'component') return { construction: ['iron', 'wood'], fuel: ['coal', 'oil'], electronics: ['copper', 'cotton'] }[i.component];
  return [...COMPONENT_ORDER];
}

/** Libellé de la monnaie des prix saisis. */
const priceUnit = (i: WageInput) => (i.priceCurrency === 'gold' ? 'gold' : pick('monnaie', 'currency'));
const g2 = (n: number) => fmtNum(n, 2);
const loc = (n: number | null) => (n === null ? null : `${fmtNum(n, 2)} ${pick('monnaie', 'currency')}`);
const gold = (n: number | null) => (n === null ? null : `${fmtNum(n, 2)} gold`);
const signed = (n: number | null, f: (x: number) => string = g2) => (n === null ? null : (n < 0 ? '−' : '') + f(Math.abs(n)));
const toneOf = (s: Status | null): Tone => (s === 'profit' ? 'positive' : s === 'loss' ? 'danger' : s === 'even' ? 'warning' : 'neutral');
const statusLabel = (s: Status | null) => (s === 'profit' ? tr('Rentable') : s === 'even' ? tr('À l’équilibre') : s === 'loss' ? tr('Déficitaire') : '—');

function Inputs({ value: v, onChange }: { value: WageInput; onChange: (n: WageInput) => void }) {
  const set = (p: Partial<WageInput>) => onChange({ ...v, ...p });
  const keys = inputKeys(v);
  const engine = v.source === 'engine';
  const bonusCount = [v.ownResource, v.industry > 0, v.electricity > 0, v.crown !== 1, v.socialism, v.workshopLevel > 0, v.crowd !== 1, v.pioneer !== 1, v.capitalLost, v.premium, v.energyBefore > 0].filter(Boolean).length;
  const setProfile = (k: number, p: Partial<WageInput['profiles'][number]>) => set({ profiles: v.profiles.map((x, j) => (j === k ? { ...x, ...p } : x)) });
  return (
    <>
      <InputSection title={tr('Entreprise')} cols={3}>
        <SelectField name="kind" label="Produit" value={v.kind} options={KINDS.map((k) => ({ value: k, label: PRODUCT_LABELS[k] }))} onChange={(kind) => set({ kind })} />
        {v.kind === 'raw' ? (
          <SelectField name="raw" label="Matière" value={v.raw} options={MATERIAL_ORDER.map((m) => ({ value: m, label: MATERIAL_LABELS[m] }))} onChange={(raw) => set({ raw })} />
        ) : v.kind === 'component' ? (
          <SelectField name="component" label="Composant" value={v.component} options={COMPONENT_ORDER.map((c) => ({ value: c, label: COMPONENT_LABELS[c] }))} onChange={(component) => set({ component })} />
        ) : (
          <SelectField name="tier" label="Tier" value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} />
        )}
        <NumericField name="companyLevel" label="Niveau de l’entreprise" integer value={v.companyLevel} onChange={(x) => set({ companyLevel: x ?? 1 })} />
      </InputSection>

      <InputSection title={tr('Production d’un poste')} cols={3}>
        <Segmented<WageSource> name="source" label="Production" value={v.source} className="sm:col-span-3"
          options={[{ value: 'engine', label: 'Calculée (moteur U29)' }, { value: 'observed', label: 'Relevée en jeu' }]} onChange={(source) => set({ source })}
          help={engine ? 'Calculée avec les stats du travailleur et les bonus de la région.' : 'Production vue dans le jeu : aucun bonus n’est réappliqué.'} />
        {engine ? (
          <>
            <NumericField name="level" label="Niveau du travailleur" integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
            <NumericField name="economy" label="Économie du travailleur" integer value={v.economy} onChange={(x) => set({ economy: x ?? 0 })} />
            <NumericField name="education" label="Éducation du travailleur" integer value={v.education} onChange={(x) => set({ education: x ?? 0 })} />
          </>
        ) : (
          <>
            <Segmented<ObservedBasis> name="observedBasis" label="Relevé" value={v.observedBasis} className="sm:col-span-2"
              options={[{ value: 'shift', label: 'Pour le poste' }, { value: 'per10', label: 'Pour 10 énergie' }, { value: 'per100', label: 'Pour 100 énergie' }]} onChange={(observedBasis) => set({ observedBasis })} />
            <NumericField name="observedUnits" label="Unités produites (brutes)" optional value={v.observedUnits} onChange={(observedUnits) => set({ observedUnits })} help="Avant taxe de production et part du salarié." />
            <NumericField name="economy" label="Économie du travailleur" integer value={v.economy} onChange={(x) => set({ economy: x ?? 0 })} help="Sert au bonus de salaire." />
          </>
        )}
        <NumericField name="energy" label="Énergie du poste" integer unit="énergie" value={v.energy} onChange={(x) => set({ energy: x ?? 0 })} />
      </InputSection>

      <AdvancedOptions title={tr('Bonus de région, capitale et fatigue')} active={bonusCount}>
        {engine ? (
          <>
            {v.kind === 'raw' ? (
              <>
                <ToggleField name="ownResource" label="Ressource propre à la région" checked={v.ownResource} onChange={(ownResource) => set({ ownResource })} />
                <NumericField name="resourceBonus" label="Bonus de gisement" unit="%" value={v.resourceBonus} onChange={(x) => set({ resourceBonus: x ?? 0 })} />
              </>
            ) : null}
            <NumericField name="industry" label="Indice industrie" value={v.industry} onChange={(x) => set({ industry: x ?? 0 })} help="0 à 10" />
            <NumericField name="electricity" label="Indice électricité" value={v.electricity} onChange={(x) => set({ electricity: x ?? 0 })} help="0 à 10" />
            <SelectField name="crown" label="Couronne" value={String(v.crown)} options={['1', '1.1', '1.2', '1.3'].map((c) => ({ value: c, label: `× ${c.replace('.', ',')}` }))} onChange={(c) => set({ crown: Number(c) })} />
            <NumericField name="workshopLevel" label="Atelier mobile (convoi)" integer value={v.workshopLevel} onChange={(x) => set({ workshopLevel: x ?? 0 })} />
            <NumericField name="crowd" label="Facteur d’affluence" value={v.crowd} onChange={(x) => set({ crowd: x ?? 1 })} help="Capacité régionale : 0,5 à 1, lu dans le jeu." />
            <NumericField name="pioneer" label="Facteur pionnier" value={v.pioneer} onChange={(x) => set({ pioneer: x ?? 1 })} />
            <ToggleField name="socialism" label="Idéologie socialiste (+15 % travail)" checked={v.socialism} onChange={(socialism) => set({ socialism })} />
            <ToggleField name="capitalLost" label="Capitale perdue (malus)" checked={v.capitalLost} onChange={(capitalLost) => set({ capitalLost })} />
          </>
        ) : null}
        <NumericField name="energyBefore" label="Énergie de travail déjà dépensée aujourd’hui" integer value={v.energyBefore} onChange={(x) => set({ energyBefore: x ?? 0 })} help="Fatigue au-delà de 10 000 énergie par jour (12 500 en Premium)." />
        <ToggleField name="premium" label="Premium" checked={v.premium} onChange={(premium) => set({ premium })} />
      </AdvancedOptions>

      <InputSection title={tr('Vente, taxes et change')} cols={2}>
        <Segmented name="priceCurrency" label="Prix saisis en" className="sm:col-span-2" value={v.priceCurrency} options={[{ value: 'gold', label: 'gold' }, { value: 'local', label: 'Monnaie de l’État' }]} onChange={(priceCurrency) => set({ priceCurrency })} />
        <NumericField name="sellPrice" label="Prix de vente du produit" unit={priceUnit(v)} optional value={v.sellPrice} onChange={(sellPrice) => set({ sellPrice })} />
        <Segmented<SaleMarket> name="market" label="Vente" value={v.market} className="sm:col-span-2"
          options={[{ value: 'global', label: 'Marché mondial' }, { value: 'local', label: 'Marché local' }, { value: 'contract', label: 'Contrat direct' }]} onChange={(market) => set({ market })} />
        {v.market !== 'contract' ? (
          <NumericField name="saleTax" label={v.market === 'global' ? 'Taxe d’export' : 'Impôt sur le revenu du vendeur'} unit="%" scale={100} value={v.saleTax} onChange={(x) => set({ saleTax: x ?? 0 })}
            help={v.market === 'global' ? 'Taux de ton pays, retenu sur la recette.' : 'Retenu sur la recette au marché local.'} />
        ) : null}
        {v.kind === 'raw' ? <NumericField name="productionTax" label="Taxe de production (en nature)" unit="%" scale={100} value={v.productionTax} onChange={(x) => set({ productionTax: x ?? 0 })} help="10 % par défaut ; Resource Plants seulement." /> : null}
        <NumericField name="fx" label="Change : 1 gold =" unit={pick('monnaie', 'currency')} optional value={v.fx} onChange={(fx) => set({ fx })} help="Unités de la monnaie de l’État pour 1 gold, lues au bureau de change. Aucun cours n’est chargé." />
        <NumericField name="incomeTax" label="Impôt sur le revenu du salarié" unit="%" scale={100} value={v.incomeTax} onChange={(x) => set({ incomeTax: x ?? 0 })} help="Réduit le net du salarié, pas le coût du patron." />
      </InputSection>

      {keys.length ? (
        <InputSection title={tr('Prix des intrants')}>
          {keys.map((k) => (
            <NumericField key={k} name={`inputPrices.${k}`} label={itemLabel(k as never)} unit={priceUnit(v)} optional value={v.inputPrices[k as never] ?? null} onChange={(x) => set({ inputPrices: { ...v.inputPrices, [k]: x } })} />
          ))}
        </InputSection>
      ) : null}

      <InputSection title={tr('Rémunération et marge')} cols={2}>
        <Segmented<WagePay> name="pay" label="Mode" value={v.pay} className="sm:col-span-2"
          options={[{ value: 'wage', label: 'Salaire' }, { value: 'share', label: 'Part de production' }, { value: 'compare', label: 'Comparer les deux' }]} onChange={(pay) => set({ pay })} />
        {v.pay !== 'share' ? (
          <>
            <NumericField name="wageBase" label="Base par 10 énergie" unit={pick('monnaie', 'currency')} value={v.wageBase} onChange={(x) => set({ wageBase: x ?? 0 })} help="Salaire actuel ou à tester, en monnaie de l’État." />
            <NumericField name="wageMultiplier" label="Multiplicateur d’Économie" value={v.wageMultiplier} onChange={(x) => set({ wageMultiplier: x ?? 0 })} help="0 à 50 : + Économie × multiplicateur ÷ 100 par 10 énergie." />
          </>
        ) : null}
        {v.pay !== 'wage' ? <NumericField name="share" label="Part du salarié" unit="%" scale={100} value={v.share} onChange={(x) => set({ share: x ?? 0.1 })} help="10 à 100 % de la production brute." /> : null}
        <div className="sm:col-span-2">
          <NumericField name="margin" label="Marge cible" unit="%" scale={100} value={v.margin} onChange={(x) => set({ margin: x ?? 0 })} help="Part du chiffre d’affaires net que le patron garde. 20 % par défaut." />
          <div className="mt-2 flex flex-wrap gap-2">
            {MARGIN_PRESETS.map((m) => (
              <button key={m} type="button" className="btn btn-ghost btn-sm" aria-pressed={Math.abs(v.margin - m) < 1e-9} onClick={() => set({ margin: m })}>
                {m === 0 ? tr('Équilibre') : `${Math.round(m * 100)} %`}
              </button>
            ))}
          </div>
        </div>
      </InputSection>

      <AdvancedOptions title={tr('Volume et coûts fixes')} active={[v.shiftsPerDay !== 1, v.workers !== 1, v.fixedPerShift > 0, v.fixedPerDay > 0].filter(Boolean).length}>
        <NumericField name="shiftsPerDay" label="Postes par jour et par travailleur" value={v.shiftsPerDay} onChange={(x) => set({ shiftsPerDay: x ?? 0 })} />
        <NumericField name="workers" label="Travailleurs" integer value={v.workers} onChange={(x) => set({ workers: x ?? 1 })} help="1 à 50 (un par niveau d’entreprise)." />
        <NumericField name="fixedPerShift" label="Coûts fixes par poste" unit={priceUnit(v)} value={v.fixedPerShift} onChange={(x) => set({ fixedPerShift: x ?? 0 })} help={v.market === 'contract' ? 'Frais de notaire et billets de coursier du contrat, par exemple.' : 'Quote-part de frais, transport…'} />
        <NumericField name="fixedPerDay" label="Coûts fixes par jour" unit={priceUnit(v)} value={v.fixedPerDay} onChange={(x) => set({ fixedPerDay: x ?? 0 })} help="Répartis sur tous les postes de la journée." />
      </AdvancedOptions>

      <AdvancedOptions title={tr('Profils de salariés comparés')} active={v.profiles.length}>
        {v.profiles.map((p, k) => (
          <div key={k} className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
            <TextField name={`profiles.${k}.label`} label={pick(`Profil ${k + 1}`, `Profile ${k + 1}`)} value={tr(p.label)} onChange={(label) => setProfile(k, { label })} />
            <NumericField name={`profiles.${k}.level`} label="Niveau" integer value={p.level} onChange={(x) => setProfile(k, { level: x ?? 1 })} />
            <NumericField name={`profiles.${k}.economy`} label="Économie" integer value={p.economy} onChange={(x) => setProfile(k, { economy: x ?? 0 })} />
            <NumericField name={`profiles.${k}.education`} label="Éducation" integer value={p.education} onChange={(x) => setProfile(k, { education: x ?? 0 })} />
          </div>
        ))}
        <p className="meta m-0 sm:col-span-2">{tr('Une offre d’emploi est commune : la base conseillée pour tous est celle du profil le plus limitant.')}</p>
      </AdvancedOptions>

      <AdvancedOptions title={tr('Prix comparés (sensibilité)')} active={v.sensPrices.filter((x) => x !== null).length}>
        {v.sensPrices.map((p, k) => (
          <NumericField key={k} name={`sensPrices.${k}`} label={pick(`Prix ${k + 1}`, `Price ${k + 1}`)} unit={priceUnit(v)} optional value={p} onChange={(x) => set({ sensPrices: v.sensPrices.map((y, j) => (j === k ? x : y)) })} />
        ))}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ priceCurrency: 'gold', sensPrices: [0.04, 0.05, 0.06, null, null] })}>{tr('Fer : 0,04 / 0,05 / 0,06 G')}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ sensPrices: [null, null, null, null, null] })}>{tr('Automatique (± 20 %)')}</button>
        </div>
      </AdvancedOptions>
    </>
  );
}

/* ---------- Résultats ---------- */

function WageBlock({ r, i }: { r: R; i: WageInput }) {
  const m = r.main;
  const a = r.advice;
  const target = r.fxKnown ? loc(a.wTargetLocal) : gold(m.wTargetGold);
  const max = r.fxKnown ? loc(a.wMaxLocal) : gold(m.wMaxGold);
  const sub = a.lossWithoutWage
    ? tr('Production non rentable même sans salaire')
    : !a.possible
      ? pick(`Marge de ${fmtPct(i.margin, 0)} impossible : maximum à l’équilibre ${max ?? '—'}`, `${fmtPct(i.margin, 0)} margin impossible: break-even maximum ${max ?? '—'}`)
      : i.wageMultiplier > 0 && a.baseTargetLocal !== null
        ? pick(`base ${g2(a.baseTargetLocal)} + Économie × ${g2(i.wageMultiplier)} ÷ 100 (Économie ${i.economy})`, `base ${g2(a.baseTargetLocal)} + Economy × ${g2(i.wageMultiplier)} ÷ 100 (Economy ${i.economy})`)
        : pick(`par 10 énergie, marge ${fmtPct(i.margin, 0)}`, `per 10 energy, ${fmtPct(i.margin, 0)} margin`);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={a.possible ? 'accent' : 'danger'} label={tr('Salaire conseillé / 10 énergie')} value={a.possible ? target : null} sub={sub} testId="wage-target" />
        </div>
        <ResultMetric label={tr('Salaire maximal (équilibre)')} value={a.lossWithoutWage ? null : max} sub={a.multMax !== null && i.wageMultiplier >= 0 ? pick(`multiplicateur max ${g2(Math.max(0, a.multMax))} avec ta base`, `max multiplier ${g2(Math.max(0, a.multMax))} with your base`) : undefined} testId="wage-max" />
        <ResultMetric label={tr('Offre saisie / 10 énergie')} value={loc(m.wage.per10Local)} tone={toneOf(m.wage.status)} sub={statusLabel(m.wage.status)} testId="wage-status" />
        <ResultMetric label={tr('Bénéfice du patron / poste')} value={signed(m.wage.profit)} unit="gold" tone={toneOf(m.wage.status)} sub={m.wage.margin === null ? undefined : pick(`marge réelle ${fmtPct(m.wage.margin, 1)}`, `actual margin ${fmtPct(m.wage.margin, 1)}`)} testId="wage-profit" />
      </MetricGrid>
      <ResultBreakdown
        caption={tr('Avec l’offre saisie')}
        rows={[
          { label: tr('Salaire brut du poste'), value: loc(m.wage.grossLocal), note: m.wage.grossGold === null ? tr('change à saisir') : `≈ ${g2(m.wage.grossGold)} gold` },
          { label: tr('Impôt du salarié'), value: m.wage.taxLocal ? `−${loc(m.wage.taxLocal)}` : loc(0) },
          { label: tr('Net reçu par le salarié'), value: loc(m.wage.netLocal), note: m.wage.netGold === null ? undefined : `≈ ${g2(m.wage.netGold)} gold`, strong: true },
          { label: tr('Salarié : net / 100 énergie'), value: gold(r.per100.workerWage) },
          { label: tr('Patron : bénéfice / 100 énergie'), value: signed(r.per100.wageProfit), unit: 'gold' },
          { label: pick(`Patron : bénéfice / jour (${fmtNum(r.perDay.shifts, 2)} poste${r.perDay.shifts > 1 ? 's' : ''})`, `Owner: profit / day (${fmtNum(r.perDay.shifts, 2)} shift${r.perDay.shifts > 1 ? 's' : ''})`), value: signed(r.perDay.wageProfit), unit: 'gold' },
          { label: tr('Point mort : prix de vente minimal'), value: gold(r.breakEvenPrice.wage), note: tr('avec ce salaire') },
        ]}
      />
    </>
  );
}

function ShareBlock({ r, i }: { r: R; i: WageInput }) {
  const m = r.main;
  const s = r.shareAdvice;
  const sub = s.target === null
    ? (s.breakEven === null ? tr('Aucune part ne couvre les coûts') : pick(`Marge de ${fmtPct(i.margin, 0)} inatteignable ; équilibre jusqu’à ${fmtPct(s.breakEven, 0)}`, `${fmtPct(i.margin, 0)} margin out of reach; break-even up to ${fmtPct(s.breakEven, 0)}`))
    : s.targetLeavesNothing
      ? tr('Le patron ne garde rien à cette part')
      : pick(`maximum pour garder ${fmtPct(i.margin, 0)} de marge ; équilibre jusqu’à ${s.breakEven === null ? '—' : fmtPct(s.breakEven, 0)}`, `maximum keeping a ${fmtPct(i.margin, 0)} margin; break-even up to ${s.breakEven === null ? '—' : fmtPct(s.breakEven, 0)}`);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={s.target === null ? 'danger' : 'accent'} label={tr('Part conseillée au salarié')} value={s.target === null ? null : fmtPct(s.target, 0)} sub={sub} testId="share-target" />
        </div>
        <ResultMetric label={pick(`Salarié reçoit (part ${fmtPct(i.share, 0)})`, `Worker receives (${fmtPct(i.share, 0)} share)`)} value={`${fmtNum(m.share.workerUnits, 0)} ${tr('unités')}`} sub={m.share.workerValue === null ? undefined : `≈ ${g2(m.share.workerValue)} gold`} testId="share-worker" />
        <ResultMetric label={tr('Patron garde')} value={`${fmtNum(m.share.ownerUnits, 0)} ${tr('unités')}`} sub={m.share.ownerRevenue === null ? undefined : pick(`vente nette ${g2(m.share.ownerRevenue)} gold`, `net sale ${g2(m.share.ownerRevenue)} gold`)} />
        <ResultMetric label={tr('Bénéfice du patron / poste')} value={signed(m.share.profit)} unit="gold" tone={toneOf(m.share.status)} sub={m.share.margin === null ? statusLabel(m.share.status) : pick(`${statusLabel(m.share.status)} · marge ${fmtPct(m.share.margin, 1)}`, `${statusLabel(m.share.status)} · margin ${fmtPct(m.share.margin, 1)}`)} testId="share-profit" />
      </MetricGrid>
      <ResultBreakdown
        caption={tr('Avec la part saisie')}
        rows={[
          { label: tr('Valeur pour le salarié s’il revend'), value: gold(m.share.workerNetValue), note: tr('après taxe de vente') },
          { label: tr('Salarié : valeur / 100 énergie'), value: gold(r.per100.workerShare) },
          { label: tr('Patron : bénéfice / 100 énergie'), value: signed(r.per100.shareProfit), unit: 'gold' },
          { label: pick(`Patron : bénéfice / jour (${fmtNum(r.perDay.shifts, 2)} poste${r.perDay.shifts > 1 ? 's' : ''})`, `Owner: profit / day (${fmtNum(r.perDay.shifts, 2)} shift${r.perDay.shifts > 1 ? 's' : ''})`), value: signed(r.perDay.shareProfit), unit: 'gold' },
          { label: tr('Point mort : prix de vente minimal'), value: gold(r.breakEvenPrice.share), note: tr('avec cette part') },
        ]}
      />
    </>
  );
}

function CompareBlock({ r, i }: { r: R; i: WageInput }) {
  const m = r.main;
  const rows: [string, string | null, string | null][] = [
    [tr('Rémunération'), loc(m.wage.per10Local) ? `${loc(m.wage.per10Local)} / 10 E` : null, fmtPct(i.share, 0)],
    [tr('Le salarié reçoit (≈ gold)'), gold(m.wage.netGold), gold(m.share.workerValue)],
    [tr('Bénéfice du patron / poste'), signed(m.wage.profit), signed(m.share.profit)],
    [tr('Marge réelle'), m.wage.margin === null ? null : fmtPct(m.wage.margin, 1), m.share.margin === null ? null : fmtPct(m.share.margin, 1)],
    [tr('Statut'), statusLabel(m.wage.status), statusLabel(m.share.status)],
    [tr('Point mort (prix minimal)'), gold(r.breakEvenPrice.wage), gold(r.breakEvenPrice.share)],
  ];
  return (
    <div className="overflow-x-auto" data-testid="wage-compare">
      <table className="w-full text-[14px]">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-1 pr-3 font-medium" />
            <th className="py-1 pr-3 font-medium">{tr('Salaire')}</th>
            <th className="py-1 font-medium">{tr('Part de production')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([l, a, b]) => (
            <tr key={l} className="border-t border-line">
              <td className="py-1.5 pr-3">{l}</td>
              <td className="py-1.5 pr-3 tabular-nums">{a ?? '—'}</td>
              <td className="py-1.5 tabular-nums">{b ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function discord(r: R, i: WageInput): string {
  const m = r.main;
  const prod = i.kind === 'raw' ? tr(MATERIAL_LABELS[i.raw]) : i.kind === 'component' ? tr(COMPONENT_LABELS[i.component]) : `${tr(PRODUCT_LABELS[i.kind])} T${i.tier}`;
  const cur = pick('monnaie', 'currency');
  const L: string[] = [];
  L.push(pick(`**Salaire rentable — ${prod}, entreprise niv. ${i.companyLevel}**`, `**Profitable wage — ${prod}, company lvl ${i.companyLevel}**`));
  L.push(pick(`Poste : ${i.energy} énergie → ${fmtNum(m.units, 0)} unités brutes, ${fmtNum(m.netUnits, 0)} disponibles`, `Shift: ${i.energy} energy → ${fmtNum(m.units, 0)} gross units, ${fmtNum(m.netUnits, 0)} available`));
  L.push(pick(`Prix ${r.priceGold === null ? '—' : g2(r.priceGold)} G · ${i.market === 'contract' ? 'contrat direct' : `taxe de vente ${fmtPct(i.saleTax, 0)}`}${i.kind === 'raw' ? ` · taxe de production ${fmtPct(i.productionTax, 0)}` : ''} · change ${i.fx === null ? '—' : `1 G = ${g2(i.fx)} ${cur}`}`,
    `Price ${r.priceGold === null ? '—' : g2(r.priceGold)} G · ${i.market === 'contract' ? 'direct contract' : `sales tax ${fmtPct(i.saleTax, 0)}`}${i.kind === 'raw' ? ` · production tax ${fmtPct(i.productionTax, 0)}` : ''} · FX ${i.fx === null ? '—' : `1 G = ${g2(i.fx)} ${cur}`}`));
  if (i.pay !== 'share') {
    const t = r.fxKnown ? loc(r.advice.wTargetLocal) : gold(m.wTargetGold);
    L.push(pick(`Salaire conseillé (marge ${fmtPct(i.margin, 0)}) : ${r.advice.possible ? `${t} / 10 E` : 'impossible'} · max ${r.fxKnown ? loc(r.advice.wMaxLocal) : gold(m.wMaxGold)} / 10 E`,
      `Advised wage (${fmtPct(i.margin, 0)} margin): ${r.advice.possible ? `${t} / 10 E` : 'impossible'} · max ${r.fxKnown ? loc(r.advice.wMaxLocal) : gold(m.wMaxGold)} / 10 E`));
    L.push(pick(`Offre ${loc(m.wage.per10Local)} / 10 E → salarié ${loc(m.wage.netLocal)} net, patron ${signed(m.wage.profit) ?? '—'} G par poste`, `Offer ${loc(m.wage.per10Local)} / 10 E → worker ${loc(m.wage.netLocal)} net, owner ${signed(m.wage.profit) ?? '—'} G per shift`));
  }
  if (i.pay !== 'wage') {
    L.push(pick(`Part conseillée : ${r.shareAdvice.target === null ? 'aucune' : fmtPct(r.shareAdvice.target, 0)} · part ${fmtPct(i.share, 0)} → salarié ${fmtNum(m.share.workerUnits, 0)} u., patron ${signed(m.share.profit) ?? '—'} G par poste`,
      `Advised share: ${r.shareAdvice.target === null ? 'none' : fmtPct(r.shareAdvice.target, 0)} · ${fmtPct(i.share, 0)} share → worker ${fmtNum(m.share.workerUnits, 0)} u., owner ${signed(m.share.profit) ?? '—'} G per shift`));
  }
  L.push(pick('Estimation BRO Academy (U29) : prix et change saisis à la main.', 'BRO Academy estimate (U29): prices and FX entered by hand.'));
  return L.join('\n');
}

function Results({ r: calc, input: i }: { r: { result: R }; input: WageInput }) {
  const r = calc.result;
  const m = r.main;
  const isRaw = i.kind === 'raw';
  const sensFmt = (x: number | null) => (x === null ? '—' : r.sensitivity.unit === 'share' ? fmtPct(x, 0) : g2(x));
  return (
    <div className="grid gap-4">
      {r.advice.lossWithoutWage ? <Notice tone="danger">{tr('Production non rentable même sans salaire : le prix de vente ne couvre pas les intrants et les frais.')}</Notice> : null}
      {i.pay === 'wage' ? <WageBlock r={r} i={i} /> : i.pay === 'share' ? <ShareBlock r={r} i={i} /> : (
        <>
          <WageBlock r={r} i={i} />
          <ShareBlock r={r} i={i} />
          <CompareBlock r={r} i={i} />
        </>
      )}
      <ResultBreakdown
        caption={tr('Production et chiffre d’affaires du poste')}
        rows={[
          { label: tr('Production brute'), value: `${fmtNum(m.units, 0)} ${tr('unités')}`, note: m.eEff < i.energy ? pick(`énergie effective ${fmtNum(m.eEff, 1)} (fatigue)`, `effective energy ${fmtNum(m.eEff, 1)} (fatigue)`) : undefined },
          ...(isRaw ? [{ label: tr('Taxe de production (en nature)'), value: `−${fmtNum(m.taxUnits, 0)}` }] : []),
          { label: tr('Production disponible'), value: `${fmtNum(m.netUnits, 0)} ${tr('unités')}` },
          { label: tr('Coût des intrants'), value: gold(m.inputCost), note: m.inputLines.map((l) => `${itemLabel(l.key)} ${fmtNum(l.quantity, 0)}`).join(', ') || undefined },
          ...(m.fixed > 0 ? [{ label: tr('Coûts fixes alloués'), value: gold(m.fixed) }] : []),
          { label: tr('Taxe sur la vente'), value: m.saleTaxPaid === null ? null : `−${g2(m.saleTaxPaid)}`, unit: 'gold' },
          { label: tr('Chiffre d’affaires net (avant rémunération)'), value: gold(m.revenue), strong: true },
          { label: tr('Coût du travail possible : équilibre / cible'), value: m.labourMax === null ? null : `${signed(m.labourMax)} / ${signed(m.labourTarget)}`, unit: 'gold' },
        ]}
      />
      {r.profiles.length && i.pay !== 'share' ? (
        <Disclosure title={tr('Profils de salariés')} meta={r.common?.limiting ? pick(`limitant : ${tr(r.common.limiting)}`, `limiting: ${tr(r.common.limiting)}`) : undefined}>
          <div className="overflow-x-auto" data-testid="wage-profiles">
            <table className="w-full text-[14px]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 pr-3 font-medium">{tr('Profil')}</th>
                  <th className="py-1 pr-3 font-medium">{tr('Unités')}</th>
                  <th className="py-1 pr-3 font-medium">{tr('Base conseillée')}</th>
                  <th className="py-1 pr-3 font-medium">{tr('Offre saisie')}</th>
                  <th className="py-1 font-medium">{tr('Patron')}</th>
                </tr>
              </thead>
              <tbody>
                {r.profiles.map((p) => (
                  <tr key={p.worker.label} className="border-t border-line">
                    <td className="py-1.5 pr-3">{tr(p.worker.label)} <span className="meta">({pick(`niv. ${p.worker.level}, Éco ${p.worker.economy}`, `lvl ${p.worker.level}, Eco ${p.worker.economy}`)})</span></td>
                    <td className="py-1.5 pr-3 tabular-nums">{fmtNum(p.units, 0)}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{p.baseTargetLocal === null ? '—' : g2(p.baseTargetLocal)}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{g2(p.wageLocal)}</td>
                    <td className="py-1.5 tabular-nums">{signed(p.profit) ?? '—'} · {statusLabel(p.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.common?.baseLocal !== null && r.common?.baseLocal !== undefined ? (
            <p className="meta mt-2 mb-0">{pick(`Offre commune : base ${g2(r.common.baseLocal)} par 10 énergie avec multiplicateur ${g2(i.wageMultiplier)} ; le profil ${tr(r.common.limiting ?? '')} la limite. Les autres profils rapportent plus.`, `Common offer: base ${g2(r.common.baseLocal)} per 10 energy with multiplier ${g2(i.wageMultiplier)}; the ${tr(r.common.limiting ?? '')} profile limits it. The other profiles earn more.`)}</p>
          ) : <p className="meta mt-2 mb-0">{tr('Base par profil : change à saisir.')}</p>}
          {i.source === 'observed' ? <p className="meta mt-1 mb-0">{tr('Production relevée : la même pour tous les profils ; seule l’Économie change leur salaire.')}</p> : null}
        </Disclosure>
      ) : null}
      {r.sensitivity.prices.length ? (
        <Disclosure title={tr('Sensibilité au prix de vente')} meta={r.sensitivity.unit === 'share' ? tr('part conseillée') : r.sensitivity.unit === 'local' ? tr('salaire conseillé / 10 énergie, monnaie') : tr('salaire conseillé / 10 énergie, gold')}>
          <div className="overflow-x-auto" data-testid="wage-sensitivity">
            <table className="w-full text-[14px]">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 pr-3 font-medium">{tr('Prix (gold)')}</th>
                  {r.sensitivity.prices.map((p) => <th key={p} className="py-1 pr-3 font-medium tabular-nums">{g2(p)}</th>)}
                </tr>
              </thead>
              <tbody>
                {r.sensitivity.rows.map((row, k) => (
                  <tr key={k} className="border-t border-line">
                    <td className="py-1.5 pr-3">{tr(row.worker)}</td>
                    {row.values.map((x, j) => <td key={j} className="py-1.5 pr-3 tabular-nums">{sensFmt(x)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="meta mt-2 mb-0">{pick(`Marge cible ${fmtPct(i.margin, 0)} ; « — » : aucune rémunération possible à ce prix.`, `Target margin ${fmtPct(i.margin, 0)}; “—”: no pay possible at this price.`)}</p>
        </Disclosure>
      ) : null}
      <CopyBlock title={tr('Résumé pour Discord')} text={discord(r, i)} testId="wage-discord" />
    </div>
  );
}

export const wageDef: ToolDef<WageInput, R> = {
  meta: getTool('salaire')!,
  schema,
  defaults: WAGE_DEFAULTS,
  exampleNote: 'Exemple : mine de fer niveau 1, travailleur niveau 30 (Économie et Éducation 50), poste de 100 énergie ; prix et change à saisir.',
  compute: (rules, i) => wages(rules, i),
  Inputs,
  Results,
  formula: [
    'Q = production du poste (moteur U29 ou relevé) ; T = ⌊Q × taxe de production⌋ ; Qnet = Q − T',
    'CA net = vente de Qnet − taxe de vente (⌊montant × taux⌋, 1 centime minimum)',
    'C = intrants (recette × Q) + coûts fixes',
    'salaire max = (CA net − C) × change × 10 / E_eff ; cible = (CA net × (1 − marge) − C) × change × 10 / E_eff',
    'salaire / 10 énergie = base + Économie × multiplicateur ÷ 100 → base conseillée = cible − Économie × multiplicateur ÷ 100',
    'part : salarié = min(⌊Q × part⌋, Qnet) ; patron = Qnet − salarié',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['economy', 'Économie', p.economy], ['education', 'Éducation', p.education], ['premium', 'Premium', p.premium]]),
  transfers: [
    {
      to: 'rentabilite',
      label: 'Vérifier ce poste dans la rentabilité industrielle',
      hint: 'Envoie produit, unités, énergie, salaire ou part et prix (gold) vers le calculateur de rentabilité.',
      build: (r, i) => profitFrom({
        kind: i.kind, tier: i.tier, raw: i.raw, component: i.component, units: r.main.units, energy: i.energy,
        pay: i.pay === 'share' ? 'share' : 'wage', wageBase: r.fxKnown && i.fx ? Math.round((i.wageBase / i.fx) * 100) / 100 : i.wageBase, wageMultiplier: r.fxKnown && i.fx ? i.wageMultiplier / i.fx : i.wageMultiplier,
        workerEconomy: i.economy, share: i.share, productionTax: i.productionTax, sellPrice: r.priceGold, sellTax: i.market === 'contract' ? 0 : i.saleTax,
        inputPrices: Object.fromEntries(r.main.inputLines.map((l) => [l.key, l.price])), shiftsPerDay: i.shiftsPerDay,
      }),
    },
  ],
  compare: (r) => [
    { id: 'wmax', label: 'Salaire max / 10 E (gold)', value: r.main.wMaxGold, format: g2, kind: 'neutral' },
    { id: 'wtarget', label: 'Salaire conseillé / 10 E (gold)', value: r.advice.possible ? r.main.wTargetGold : null, format: g2, kind: 'neutral' },
    { id: 'wprofit', label: 'Bénéfice patron (salaire)', value: r.main.wage.profit, format: g2, unit: 'gold', kind: 'gain' },
    { id: 'share', label: 'Part conseillée', value: r.shareAdvice.target, format: (n) => fmtPct(n, 0), kind: 'neutral' },
    { id: 'sprofit', label: 'Bénéfice patron (part)', value: r.main.share.profit, format: g2, unit: 'gold', kind: 'gain' },
    { id: 'units', label: 'Production brute', value: r.main.units, format: (n) => fmtNum(n, 0), kind: 'gain' },
  ],
  copy: (r, i) => ({ inputs: pick(`${i.energy} énergie, ${fmtNum(r.main.units, 0)} unités, prix ${r.priceGold === null ? '—' : g2(r.priceGold)} G`, `${i.energy} energy, ${fmtNum(r.main.units, 0)} units, price ${r.priceGold === null ? '—' : g2(r.priceGold)} G`), outputs: discord(r, i) }),
  summary: (r, i) => {
    if (i.pay === 'share') return r.shareAdvice.target === null ? pick('Aucune part conseillée.', 'No advised share.') : pick(`Part conseillée ${fmtPct(r.shareAdvice.target, 0)}.`, `Advised share ${fmtPct(r.shareAdvice.target, 0)}.`);
    if (!r.advice.possible) return pick('Aucun salaire ne tient la marge cible.', 'No wage keeps the target margin.');
    const t = r.fxKnown ? loc(r.advice.wTargetLocal) : gold(r.main.wTargetGold);
    return pick(`Salaire conseillé ${t} par 10 énergie.`, `Advised wage ${t} per 10 energy.`);
  },
  labels: {
    kind: 'produit', tier: 'tier', raw: 'matière', component: 'composant', companyLevel: 'niveau d’entreprise', source: 'production', observedBasis: 'relevé', observedUnits: 'unités relevées',
    level: 'niveau', economy: 'Économie', education: 'Éducation', energy: 'énergie du poste', energyBefore: 'énergie déjà dépensée', shiftsPerDay: 'postes par jour', workers: 'travailleurs',
    priceCurrency: 'monnaie des prix', sellPrice: 'prix de vente', market: 'vente', saleTax: 'taxe de vente', productionTax: 'taxe de production', fx: 'change', incomeTax: 'impôt du salarié', margin: 'marge cible',
    pay: 'mode', wageBase: 'base', wageMultiplier: 'multiplicateur', share: 'part', fixedPerShift: 'coûts fixes / poste', fixedPerDay: 'coûts fixes / jour',
  },
};

export default function WageTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={wageDef} {...props} />;
}
