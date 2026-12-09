import { tr } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ClearLocalData } from '@/components/content/ClearLocalData';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "a-propos/", "À propos");
}

const REPORT_URL = process.env.NEXT_PUBLIC_REPORT_URL;

export default async function About({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  return (
    <div className="prose-lab flex flex-col gap-2">
      <div className="micro text-muted">{tr("BRO Academy · Game Laboratory")}</div>
      <h1 className="h1 m-0 mb-2">{tr("À propos")}</h1>
      <p><strong>{tr("Le savoir fait notre force.")}</strong> {tr("BRO Academy est un guide communautaire et une boîte à outils pour Parlamentum, préparés par des joueurs de BRO (Bretagne Réunie et Ouverte). Ce n’est pas une publication officielle du jeu.")}</p>
      <p>{tr("Le contenu public s’adresse aux joueurs de tous les partis. Il sépare les règles du jeu, documentées avec leurs sources, des conseils communautaires, toujours signalés comme tels.")}</p>
      <h2 className="h2 mt-4">{tr("Ce que fait le site, et ce qu’il ne fait pas")}</h2>
      <ul>
        <li>{tr("Les calculs tournent dans ton navigateur, sans compte, sans IA et sans connexion au jeu.")}</li>
        <li>{tr("Aucun identifiant ni jeton Parlamentum n’est demandé ; rien n’est envoyé à un serveur.")}</li>
        <li>{tr("Aucun outil ne joue à ta place : pas d’entraînement, de vote, de message ni d’achat automatique.")}</li>
        <li>{tr("Les liens partagés contiennent seulement les paramètres de calcul, jamais le profil.")}</li>
      </ul>
      <h2 className="h2 mt-4">{tr("Données locales")}</h2>
      <p>{tr("Par défaut, seule ta préférence de thème est enregistrée dans ce navigateur. Ton profil, tes favoris et tes scénarios ne le sont que si tu les enregistres toi-même (page")} <Link href={`/${getRenderLocale()}/profil/`}>{tr("Profil et données")}</Link>).</p>
      <ClearLocalData />
      {REPORT_URL ? (
        <>
          <h2 className="h2 mt-4">{tr("Signaler une erreur")}</h2>
          <p><a href={REPORT_URL} rel="noopener noreferrer">{tr("Signaler une règle ou un calcul erroné")}</a></p>
        </>
      ) : null}
    </div>
  );
}
