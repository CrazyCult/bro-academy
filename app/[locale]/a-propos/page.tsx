import type { Metadata } from 'next';
import Link from 'next/link';
import { ClearLocalData } from '@/components/content/ClearLocalData';

export const metadata: Metadata = { title: 'À propos', alternates: { canonical: '/fr/a-propos/' } };

const REPORT_URL = process.env.NEXT_PUBLIC_REPORT_URL;

export default function About() {
  return (
    <div className="prose-lab flex flex-col gap-2">
      <div className="micro text-muted">BRO Academy · Game Laboratory</div>
      <h1 className="h1 m-0 mb-2">À propos</h1>
      <p><strong>Le savoir fait notre force.</strong> BRO Academy est un guide communautaire et une boîte à outils pour Parlamentum, préparés par des joueurs de BRO (Bretagne Réunie et Ouverte). Ce n’est pas une publication officielle du jeu.</p>
      <p>Le contenu public s’adresse aux joueurs de tous les partis. Il sépare les règles du jeu, documentées avec leurs sources, des conseils communautaires, toujours signalés comme tels.</p>
      <h2 className="h2 mt-4">Ce que fait le site, et ce qu’il ne fait pas</h2>
      <ul>
        <li>Les calculs tournent dans ton navigateur, sans compte, sans IA et sans connexion au jeu.</li>
        <li>Aucun identifiant ni jeton Parlamentum n’est demandé ; rien n’est envoyé à un serveur.</li>
        <li>Aucun outil ne joue à ta place : pas d’entraînement, de vote, de message ni d’achat automatique.</li>
        <li>Les liens partagés contiennent seulement les paramètres de calcul, jamais le profil.</li>
      </ul>
      <h2 className="h2 mt-4">Données locales</h2>
      <p>Par défaut, seule ta préférence de thème est enregistrée dans ce navigateur. Ton profil, tes favoris et tes scénarios ne le sont que si tu les enregistres toi-même (page <Link href="/fr/profil/">Profil et données</Link>).</p>
      <ClearLocalData />
      {REPORT_URL ? (
        <>
          <h2 className="h2 mt-4">Signaler une erreur</h2>
          <p><a href={REPORT_URL} rel="noopener noreferrer">Signaler une règle ou un calcul erroné</a></p>
        </>
      ) : null}
    </div>
  );
}
