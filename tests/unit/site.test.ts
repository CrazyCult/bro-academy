import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CHANGELOG } from '@/content/changelog';
import { PUBLISHED_SHEETS, catalogIssues, getSheetById } from '@/lib/catalog';
import { parseFrNumber } from '@/lib/formatting';
import { buildIndex, search } from '@/lib/search';
import { decodeScenario, encodeScenario, MAX_SCENARIO_LENGTH } from '@/lib/scenario';
import { PUBLISHED_TOOLS, toolIssues } from '@/lib/tools/registry';
import { activeRuleset as rs, listRulesByStatus } from '@/lib/rules/registry';

describe('Catalogue et registre', () => {
  it('aucune incohérence de catalogue ni d’outil', () => {
    expect(catalogIssues()).toEqual([]);
    expect(toolIssues()).toEqual([]);
  });
  it('les 34 fiches sont publiées', () => {
    expect(PUBLISHED_SHEETS).toHaveLength(34);
    const all = JSON.parse(readFileSync('content/catalog.json', 'utf8')).sheets as { id: string }[];
    expect(all).toHaveLength(34);
  });
  it('le journal ne cite que des fiches publiées', () => {
    for (const c of CHANGELOG) for (const id of c.sheets) expect(getSheetById(id)).toBeDefined();
  });
  it('règles non vérifiées listées avec une note', () => {
    const open = listRulesByStatus(rs, ['provisional', 'conflict', 'unknown']);
    expect(open.length).toBeGreaterThan(0);
    expect(open.map((o) => o.path)).toContain('production.crowd');
    expect(open.map((o) => o.path)).not.toContain('combat.energyBlock');
    for (const o of open) expect(o.rule.note, o.path).toBeTruthy();
  });
});

describe('Recherche locale', () => {
  const idx = buildIndex();
  it.each([
    ['03', 'Comment gagner de l’or'],
    ['fiche 01', 'Progression, XP et compétences'],
    ['or', 'Comment gagner de l’or'],
    ['gold', 'Comment gagner de l’or'],
    ['force', 'Progression, XP et compétences'],
    ['strength', 'Progression, XP et compétences'],
    ['convoi', 'Convois'],
    ['éducation', 'Progression, XP et compétences'],
  ])('« %s » → %s', (q, title) => {
    expect(search(idx, q).sheets[0]?.title).toBe(title);
  });
  it('« T5 » et « heure dorée » trouvent un outil', () => {
    expect(search(idx, 'T5').tools.map((t) => t.id)).toContain('stockage');
    expect(search(idx, 'heure dorée').tools.map((t) => t.id)).toContain('xp-niveau');
  });
  it('aucun résultat ne pointe vers une fiche non publiée', () => {
    const published = new Set(PUBLISHED_SHEETS.map((s) => s.id));
    for (const q of ['chaînes de production', 'rébellion', 'entrepôt', 'presse']) for (const d of search(idx, q).sheets) expect(published.has(d.id)).toBe(true);
    expect(search(idx, 'chaînes de production').sheets[0]?.id).toBe('06');
    expect(idx.every((d) => d.href.startsWith('/fr/'))).toBe(true);
  });
  it('index anglais : titres traduits, liens /en/, recherche dans les deux langues', () => {
    const en = buildIndex('en');
    expect(en.every((d) => d.href.startsWith('/en/'))).toBe(true);
    expect(search(en, 'gold').sheets[0]?.title).toBe('How to earn gold');
    expect(search(en, 'warehouse').sheets[0]?.id).toBe('30');
    expect(search(en, 'entrepôt').sheets[0]?.id).toBe('30');
    expect(search(en, 'rebellion').sheets.map((d) => d.id)).toContain('13');
    expect(search(en, 'naval war').tools.map((t) => t.id)).toContain('naval');
    // Aucun titre anglais ne reste en français.
    expect(en.filter((d) => /[éèàç]/.test(d.title)).map((d) => d.title)).toEqual([]);
  });
  it('toutes les fiches publiées ont un corps français et anglais, enregistrés', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const index = readFileSync('content/index.ts', 'utf8');
    for (const lang of ['fr', 'en'] as const) {
      const files = readdirSync(`content/${lang}`);
      for (const s of PUBLISHED_SHEETS) {
        const f = files.find((x) => x.startsWith(`${s.id}-`));
        expect(f, `${lang} ${s.id}`).toBeTruthy();
        expect(index).toContain(`'./${lang}/${f}'`);
      }
    }
  });
});

describe('Codec de scénario', () => {
  const schema = z.object({ a: z.number() });
  it('aller-retour avec scénario B', () => {
    const s = encodeScenario({ v: 1, t: 'x', r: rs.id, a: { a: 1 }, b: { a: 2 } });
    expect(decodeScenario(s, 'x', schema)).toEqual({ ok: true, a: { a: 1 }, b: { a: 2 }, rulesetId: rs.id });
  });
  it('refuse lien illisible, trop long, autre outil, schéma invalide', () => {
    expect(decodeScenario('%%%', 'x', schema).ok).toBe(false);
    expect(decodeScenario('a'.repeat(MAX_SCENARIO_LENGTH + 1), 'x', schema).ok).toBe(false);
    expect(decodeScenario(encodeScenario({ v: 1, t: 'y', r: '', a: { a: 1 } }), 'x', schema).ok).toBe(false);
    expect(decodeScenario(encodeScenario({ v: 1, t: 'x', r: '', a: { a: 'z' } }), 'x', schema).ok).toBe(false);
  });
});

describe('Saisie FR', () => {
  it('accepte espaces de milliers et virgule décimale', () => {
    expect(parseFrNumber('3 339')).toEqual({ ok: true, value: 3339 });
    expect(parseFrNumber('3 339')).toEqual({ ok: true, value: 3339 });
    expect(parseFrNumber('12,5')).toEqual({ ok: true, value: 12.5 });
  });
  it('refuse ambiguïtés, décimales pour un entier, vide requis', () => {
    expect(parseFrNumber('1.234').ok).toBe(false);
    expect(parseFrNumber('12,5', { integer: true }).ok).toBe(false);
    expect(parseFrNumber('').ok).toBe(false);
    expect(parseFrNumber('', { optional: true })).toEqual({ ok: true, value: null });
    expect(parseFrNumber('abc').ok).toBe(false);
  });
});

describe('Contrastes WCAG AA des tokens (Partie B §2.1)', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const block = (sel: string) => {
    const i = css.indexOf(sel);
    const body = css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
    return Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  };
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x! + 0.05) / (y! + 0.05);
  };
  for (const [name, sel] of [['sombre', ":root[data-theme='dark']"], ['clair', ":root[data-theme='light']"]] as const) {
    const t = block(sel);
    it(`thème ${name} : textes ≥ 4,5:1 sur fonds et surfaces`, () => {
      for (const fg of ['text', 'muted', 'accent', 'positive', 'warning', 'danger', 'info']) {
        for (const bg of ['bg', 'surface', 'surface-raised', 'surface-input']) {
          expect(ratio(t[fg]!, t[bg]!), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(ratio(t['on-accent']!, t['accent-solid']!)).toBeGreaterThanOrEqual(4.5);
      for (const c of ['cat-progression', 'cat-economie', 'cat-militaire', 'cat-politique', 'cat-diplomatie', 'cat-guides']) {
        expect(ratio(t[c]!, t['surface']!), c).toBeGreaterThanOrEqual(3);
      }
      expect(ratio(t['border-strong']!, t['surface-input']!), 'contour des contrôles').toBeGreaterThanOrEqual(3);
    });
  }
  it('tous les outils publiés ont un composant', () => {
    const src = readFileSync('components/calculators/ToolRenderer.tsx', 'utf8');
    for (const t of PUBLISHED_TOOLS) expect(src).toContain(`${t.id.includes('-') ? `'${t.id}'` : t.id}:`);
  });
});
