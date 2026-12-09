import type { ComponentType } from 'react';
import Fr01 from './fr/01-progression.mdx';
import Fr02 from './fr/02-convois.mdx';
import Fr03 from './fr/03-or.mdx';
import Fr04 from './fr/04-entreprises.mdx';
import Fr05 from './fr/05-production.mdx';
import Fr07 from './fr/07-marches.mdx';
import Fr08 from './fr/08-energie.mdx';
import Fr09 from './fr/09-degats.mdx';
import Fr10 from './fr/10-armes.mdx';
import Fr16 from './fr/16-elections.mdx';
import Fr18 from './fr/18-parlement.mdx';

/**
 * Corps éditoriaux des fiches publiées, par langue et identifiant stable.
 * Pour ajouter une fiche : créer content/fr/NN-slug.mdx, l'enregistrer ici
 * et passer son statut à « published » dans catalog.json.
 */
export const SHEET_BODIES: Record<string, Record<string, ComponentType>> = {
  fr: { '01': Fr01, '02': Fr02, '03': Fr03, '04': Fr04, '05': Fr05, '07': Fr07, '08': Fr08, '09': Fr09, '10': Fr10, '16': Fr16, '18': Fr18 },
};
