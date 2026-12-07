import type { ComponentType } from 'react';
import Fr01 from './fr/01-progression.mdx';
import Fr02 from './fr/02-convois.mdx';
import Fr03 from './fr/03-or.mdx';

/**
 * Corps éditoriaux des fiches publiées, par langue et identifiant stable.
 * Pour ajouter une fiche : créer content/fr/NN-slug.mdx, l'enregistrer ici
 * et passer son statut à « published » dans catalog.json.
 */
export const SHEET_BODIES: Record<string, Record<string, ComponentType>> = {
  fr: { '01': Fr01, '02': Fr02, '03': Fr03 },
};
