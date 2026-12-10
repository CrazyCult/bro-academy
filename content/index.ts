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

import En01 from './en/01-progression.mdx';
import En02 from './en/02-convois.mdx';
import En03 from './en/03-or.mdx';
import En04 from './en/04-entreprises.mdx';
import En05 from './en/05-production.mdx';
import En06 from './en/06-chaines.mdx';
import En07 from './en/07-marches.mdx';
import En08 from './en/08-energie.mdx';
import En09 from './en/09-degats.mdx';
import En10 from './en/10-armes.mdx';
import En11 from './en/11-guerre.mdx';
import En12 from './en/12-navale.mdx';
import En13 from './en/13-rebellions.mdx';
import En14 from './en/14-bonus-militaires.mdx';
import En15 from './en/15-preparer-guerre.mdx';
import En16 from './en/16-elections.mdx';
import En17 from './en/17-gouvernement.mdx';
import En18 from './en/18-parlement.mdx';
import En19 from './en/19-regimes.mdx';
import En20 from './en/20-ideologies.mdx';
import En21 from './en/21-autonomie.mdx';
import En22 from './en/22-organisations.mdx';
import En23 from './en/23-infrastructures.mdx';
import En24 from './en/24-debuter.mdx';
import En25 from './en/25-combattant.mdx';
import En26 from './en/26-industriel.mdx';
import En27 from './en/27-routine.mdx';
import En28 from './en/28-evenements.mdx';
import En29 from './en/29-erreurs.mdx';
import En30 from './en/30-entrepots.mdx';
import En31 from './en/31-voyages.mdx';
import En32 from './en/32-contrats.mdx';
import En33 from './en/33-drones.mdx';
import En34 from './en/34-presse.mdx';

/**
 * Corps éditoriaux des fiches publiées, par langue et identifiant stable.
 * Pour ajouter une fiche : créer content/fr/NN-slug.mdx et content/en/NN-slug.mdx, les enregistrer ici
 * et passer son statut à « published » dans catalog.json.
 */
export const SHEET_BODIES: Record<string, Record<string, ComponentType>> = {
  fr: { '01': Fr01, '02': Fr02, '03': Fr03, '04': Fr04, '05': Fr05, '07': Fr07, '08': Fr08, '09': Fr09, '10': Fr10, '16': Fr16, '18': Fr18, '06': Fr06, '11': Fr11, '12': Fr12, '13': Fr13, '14': Fr14, '15': Fr15, '17': Fr17, '19': Fr19, '20': Fr20, '21': Fr21, '22': Fr22, '23': Fr23, '24': Fr24, '25': Fr25, '26': Fr26, '27': Fr27, '28': Fr28, '29': Fr29, '30': Fr30, '31': Fr31, '32': Fr32, '33': Fr33, '34': Fr34 },
  en: { '01': En01, '02': En02, '03': En03, '04': En04, '05': En05, '06': En06, '07': En07, '08': En08, '09': En09, '10': En10, '11': En11, '12': En12, '13': En13, '14': En14, '15': En15, '16': En16, '17': En17, '18': En18, '19': En19, '20': En20, '21': En21, '22': En22, '23': En23, '24': En24, '25': En25, '26': En26, '27': En27, '28': En28, '29': En29, '30': En30, '31': En31, '32': En32, '33': En33, '34': En34 },
};
