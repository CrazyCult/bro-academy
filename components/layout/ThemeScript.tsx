/**
 * Applique le thème avant le premier rendu pour éviter le flash (Partie B §13).
 * Préférence : 'dark' (défaut), 'light' ou 'system', stockée localement.
 */
export const THEME_KEY = 'bro-academy:theme';

const code = `(function(){try{var p=localStorage.getItem('${THEME_KEY}')||'dark';var t=p==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):p;document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark');}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
