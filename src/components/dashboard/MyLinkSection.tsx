import { useCallback, useEffect, useRef, useState } from 'react';
import { formatNumber } from '../../lib/format';
import { makeQrDataUrl } from '../../lib/qr';
import {
  copyToClipboard,
  downloadDataUrl,
  facebookUrl,
  shareMessage,
  smsUrl,
  whatsappUrl,
} from '../../lib/share';
import { PUBLIC_HOST, displayLinkFor, linkFor, type Profile } from '../../lib/supabase';
import { patternStyle } from '../../lib/theme';
import RenameLinkModal from './RenameLinkModal';

interface MyLinkSectionProps {
  profile: Profile;
  onSlugChanged: (newSlug: string) => void;
}

const BUTTON =
  'inline-flex items-center justify-center rounded-xl px-4 py-3.5 text-base font-extrabold text-center transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60';

export default function MyLinkSection({ profile, onSlugChanged }: MyLinkSectionProps) {
  const link = linkFor(profile.slug);

  const [qrUrl, setQrUrl] = useState('');
  const [qrError, setQrError] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // Le QR code est recréé automatiquement quand le lien change.
  useEffect(() => {
    let cancelled = false;
    setQrError(false);
    makeQrDataUrl(link)
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!cancelled) setQrError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [link]);

  async function copyLink() {
    showToast((await copyToClipboard(link)) ? 'Lien copié.' : 'Copie impossible. Copie le lien à la main.');
  }

  async function shareTikTok() {
    const ok = await copyToClipboard(link);
    showToast(
      ok
        ? 'Lien copié. Ouvre TikTok et colle-le dans ta bio.'
        : 'Copie impossible. Copie le lien à la main pour TikTok.',
    );
  }

  function downloadQr() {
    if (!qrUrl) return;
    downloadDataUrl(qrUrl, `lipa-qr-${profile.slug}.png`);
  }

  async function shareQr() {
    if (!qrUrl) return;
    try {
      const blob = await (await fetch(qrUrl)).blob();
      const file = new File([blob], `lipa-qr-${profile.slug}.png`, { type: 'image/png' });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Mon QR code LIPA', text: shareMessage(link) });
      } else {
        downloadQr();
        showToast('Partage indisponible sur cet appareil : le QR a été téléchargé.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error(error);
      showToast('Le QR n’a pas pu être partagé.');
    }
  }

  return (
    <section
      id="mon-link"
      aria-labelledby="mon-link-title"
      className="scroll-mt-20 overflow-hidden rounded-3xl bg-[#0B0B0B] text-white shadow-2xl"
      style={patternStyle}
    >
      <div className="h-3 bg-[repeating-linear-gradient(90deg,#FFC800_0_28px,#0B0B0B_28px_56px)]" />

      <div className="px-5 py-10 sm:px-10 sm:py-14">
        <h2
          id="mon-link-title"
          className="text-center text-5xl font-black tracking-tight text-[#FFC800] sm:text-6xl"
        >
          MON LINK
        </h2>
        <p className="mx-auto mt-3 max-w-md text-center text-base text-white/80 sm:text-lg">
          C’est ici que tu gagnes de l’argent. Partage ce lien partout.
        </p>

        {/* 1. Le lien */}
        <div className="mt-9 rounded-2xl border-4 border-[#FFC800] bg-[#0B0B0B]/90 p-5 text-center sm:p-8">
          <p className="text-sm font-semibold text-white/70 sm:text-base">
            Emmerys Lipa African / {profile.username}
          </p>
          <p className="mt-2 break-all text-3xl font-black leading-tight text-[#FFC800] sm:text-5xl lg:text-6xl">
            {displayLinkFor(profile.slug)}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <a
            href={whatsappUrl(link)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUTTON} bg-[#25D366] text-[#0B0B0B] hover:bg-[#1FBE5A]`}
          >
            Partager via WhatsApp
          </a>
          <a
            href={facebookUrl(link)}
            target="_blank"
            rel="noopener noreferrer"
            className={`${BUTTON} bg-[#1877F2] text-white hover:bg-[#1468D8]`}
          >
            Facebook
          </a>
          <button
            type="button"
            onClick={() => void shareTikTok()}
            className={`${BUTTON} bg-white text-[#0B0B0B] hover:bg-white/90`}
          >
            TikTok
          </button>
          <button
            type="button"
            onClick={() => void copyLink()}
            className={`${BUTTON} bg-[#FFC800] text-[#0B0B0B] hover:bg-[#E6B400]`}
          >
            Copier le lien
          </button>
          <a
            href={smsUrl(link)}
            className={`${BUTTON} border-2 border-[#FFC800] text-[#FFC800] hover:bg-[#FFC800]/15`}
          >
            Contacts
          </a>
          <button
            type="button"
            onClick={() => showToast('La boutique arrive bientôt.')}
            className={`${BUTTON} border-2 border-[#FFC800] text-[#FFC800] hover:bg-[#FFC800]/15`}
          >
            Boutique
          </button>
        </div>

        {/* 2. Statistiques */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5">
          <div className="rounded-2xl border-2 border-[#FFC800]/60 bg-white/5 p-4 text-center sm:p-6">
            <p className="text-5xl font-black text-[#FFC800] sm:text-6xl">
              {formatNumber(profile.link_views)}
            </p>
            <p className="mt-2 text-sm font-semibold text-white/85 sm:text-base">
              fois que ton lien a été vu
            </p>
          </div>
          <div className="rounded-2xl border-2 border-[#FFC800]/60 bg-white/5 p-4 text-center sm:p-6">
            <p className="text-5xl font-black text-[#FFC800] sm:text-6xl">
              {formatNumber(profile.link_clicks)}
            </p>
            <p className="mt-2 text-sm font-semibold text-white/85 sm:text-base">
              fois que ton lien a été cliqué
            </p>
          </div>
        </div>

        {/* 3. QR code */}
        <div className="mx-auto mt-10 max-w-md rounded-3xl bg-[#FFC800] p-5 text-center text-[#0B0B0B] sm:p-7">
          <h3 className="text-2xl font-black">Ton QR code</h3>
          <p className="mt-1 text-sm font-semibold text-[#0B0B0B]/75">
            Tes clients le scannent avec leur téléphone pour te payer.
          </p>

          <div className="mx-auto mt-4 flex aspect-square w-full max-w-[18rem] items-center justify-center rounded-2xl bg-white p-3">
            {qrUrl && !qrError && (
              <img
                src={qrUrl}
                alt={`QR code du lien ${displayLinkFor(profile.slug)}`}
                className="h-full w-full"
              />
            )}
            {!qrUrl && !qrError && <span className="font-semibold text-[#0B0B0B]/60">Création du QR…</span>}
            {qrError && (
              <span role="alert" className="px-4 font-semibold text-[#B3261E]">
                Le QR code n’a pas pu être créé.
              </span>
            )}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void shareQr()}
              disabled={!qrUrl}
              className={`${BUTTON} bg-[#0B0B0B] text-[#FFC800] hover:bg-[#1C1C1C] disabled:opacity-50`}
            >
              Partager le QR
            </button>
            <button
              type="button"
              onClick={downloadQr}
              disabled={!qrUrl}
              className={`${BUTTON} border-2 border-[#0B0B0B] text-[#0B0B0B] hover:bg-[#0B0B0B]/10 disabled:opacity-50`}
            >
              Télécharger le QR (PNG)
            </button>
          </div>
        </div>

        {/* 4. Personnalisation */}
        <div className="mx-auto mt-10 max-w-md text-center">
          <button
            type="button"
            onClick={() => setRenaming(true)}
            className={`${BUTTON} w-full border-2 border-white text-white hover:bg-white/10`}
          >
            Changez le nom du lien
          </button>
          <p className="mt-2 text-sm text-white/65">Exemple : {PUBLIC_HOST}/mon-nom</p>
        </div>
      </div>

      {renaming && (
        <RenameLinkModal
          currentSlug={profile.slug}
          onClose={() => setRenaming(false)}
          onRenamed={(newSlug) => {
            setRenaming(false);
            onSlugChanged(newSlug);
            showToast('Ton lien a été changé.');
          }}
        />
      )}

      <div
        role="status"
        aria-live="polite"
        className={`fixed inset-x-4 bottom-6 z-50 mx-auto max-w-sm rounded-xl bg-[#FFC800] px-5 py-3.5 text-center font-extrabold text-[#0B0B0B] shadow-2xl transition-opacity ${
          toast ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {toast}
      </div>
    </section>
  );
}
