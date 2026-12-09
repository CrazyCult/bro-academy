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
import Fr06 from './fr/06-chaines.mdx';
import Fr11 from './fr/11-guerre.mdx';
import Fr12 from './fr/12-navale.mdx';
import Fr13 from './fr/13-rebellions.mdx';
import Fr14 from './fr/14-bonus-militaires.mdx';
import Fr15 from './fr/15-preparer-guerre.mdx';
import Fr17 from './fr/17-gouvernement.mdx';
import Fr19 from './fr/19-regimes.mdx';
import Fr20 from './fr/20-ideologies.mdx';
import Fr21 from './fr/21-autonomie.mdx';
import Fr22 from './fr/22-organisations.mdx';
import Fr23 from './fr/23-infrastructures.mdx';
import Fr24 from './fr/24-debuter.mdx';
import Fr25 from './fr/25-combattant.mdx';
import Fr26 from './fr/26-industriel.mdx';
import Fr27 from './fr/27-routine.mdx';
import Fr28 from './fr/28-evenements.mdx';
import Fr29 from './fr/29-erreurs.mdx';
import Fr30 from './fr/30-entrepots.mdx';
import Fr31 from './fr/31-voyages.mdx';
import Fr32 from './fr/32-contrats.mdx';
import Fr33 from './fr/33-drones.mdx';
import Fr34 from './fr/34-presse.mdx';

/**
 * Corps éditoriaux des fiches publiées, par langue et identifiant stable.
 * Pour ajouter une fiche : créer content/fr/NN-slug.mdx, l'enregistrer ici
 * et passer son statut à « published » dans catalog.json.
 */
export const SHEET_BODIES: Record<string, Record<string, ComponentType>> = {
  fr: { '01': Fr01, '02': Fr02, '03': Fr03, '04': Fr04, '05': Fr05, '07': Fr07, '08': Fr08, '09': Fr09, '10': Fr10, '16': Fr16, '18': Fr18, '06': Fr06, '11': Fr11, '12': Fr12, '13': Fr13, '14': Fr14, '15': Fr15, '17': Fr17, '19': Fr19, '20': Fr20, '21': Fr21, '22': Fr22, '23': Fr23, '24': Fr24, '25': Fr25, '26': Fr26, '27': Fr27, '28': Fr28, '29': Fr29, '30': Fr30, '31': Fr31, '32': Fr32, '33': Fr33, '34': Fr34 },
};
