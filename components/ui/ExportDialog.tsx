'use client';

import { tr } from '@/lib/tr';
import { Check, Copy, Download, ImageDown, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { renderCards, slugFile, type CardSpec } from '@/lib/export/card';

/** Bouton + dialogue d'export PNG. En cas d'échec : message utile et alternatives (Partie B §11). */
export function ExportPngButton({ build, label = 'Image PNG', className = 'btn btn-sm btn-ghost' }: { build: () => CardSpec; label?: string; className?: string }) {
  const [spec, setSpec] = useState<CardSpec | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  // Le contenu est figé à l'ouverture : un recalcul de la page ne relance pas le rendu.
  const close = useCallback(() => {
    setSpec(null);
    btn.current?.focus();
  }, []);
  return (
    <>
      <button ref={btn} type="button" className={className} onClick={() => setSpec(build())}>
        <ImageDown size={15} aria-hidden="true" />
        {label}
      </button>
      {spec ? <ExportDialog spec={spec} onClose={close} /> : null}
    </>
  );
}

function ExportDialog({ spec, onClose }: { spec: CardSpec; onClose: () => void }) {
  const [images, setImages] = useState<{ url: string; blob: Blob }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    (async () => {
      try {
        const canvases = await renderCards(spec);
        const out: { url: string; blob: Blob }[] = [];
        for (const c of canvases) {
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
          if (!blob) throw new Error('Conversion PNG impossible');
          const url = URL.createObjectURL(blob);
          urls.push(url);
          out.push({ url, blob });
        }
        if (alive) setImages(out);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Erreur inconnue');
      }
    })();
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      window.removeEventListener('keydown', onKey);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [spec, onClose]);

  const canCopy = typeof window !== 'undefined' && 'ClipboardItem' in window && Boolean(navigator.clipboard?.write);
  const base = slugFile(`bro-academy-${spec.sheetLabel}-${spec.title}`);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 pt-[5vh]" style={{ background: 'color-mix(in srgb, var(--bg) 75%, transparent)' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={tr("Export PNG pour Discord")} className="panel w-full max-w-[760px] p-4 md:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="h3 m-0">{tr("Image PNG pour Discord")}</h2>
            <p className="meta m-0">1200 × 1600 px · {images ? tr(`${images.length} carte${images.length > 1 ? 's' : ''}`) : tr('rendu en cours…')}</p>
          </div>
          <button ref={closeBtn} type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label={tr("Fermer")}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {error ? (
          <div className="rounded-lg border px-3 py-2 text-[14px]" style={{ borderColor: 'var(--danger)', background: 'var(--danger-bg)' }} role="alert">
            Export impossible dans ce navigateur ({error}). Utilise « Copier le résultat » ou « Imprimer ».
          </div>
        ) : null}
        {images ? (
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
            {images.map((im, i) => (
              <li key={im.url} className="flex flex-col gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- aperçu d'un blob local */}
                <img src={im.url} alt={`Carte ${i + 1} : ${spec.title}`} className="w-full rounded-lg border border-line" />
                <div className="flex flex-wrap gap-2">
                  <a className="btn btn-sm btn-primary" href={im.url} download={`${base}${images.length > 1 ? `-${i + 1}` : ''}.png`}>
                    <Download size={15} aria-hidden="true" />
                    {tr("Télécharger")}
                  </a>
                  {canCopy ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.write([new ClipboardItem({ 'image/png': im.blob })]);
                          setCopied(i);
                          setTimeout(() => setCopied(null), 2000);
                        } catch {
                          setError('copie de l’image refusée par le navigateur ; télécharge-la');
                        }
                      }}
                    >
                      {copied === i ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                      {copied === i ? tr('Image copiée') : tr('Copier l’image')}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : !error ? (
          <p className="meta" role="status">{tr("Rendu des cartes…")}</p>
        ) : null}
        <p className="meta mt-3 mb-0">{tr("Rien n’est envoyé : l’image est créée dans ton navigateur. Colle-la ou glisse-la dans Discord.")}</p>
      </div>
    </div>
  );
}
