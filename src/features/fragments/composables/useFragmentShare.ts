import { ref, type Ref } from 'vue';
import { ROUTES } from '@/config/index.config';
import type { Fragment } from '@/types/fragments';
import { croppedFragmentPageSvg, svgDataUri } from '@/features/fragments/lib/fragment-crops';
import {
  renderFragmentCardCanvas,
  type CardImage,
} from '@/features/fragments/lib/fragment-card-canvas';

export interface FragmentShareDeps {
  renderBlob?: (fragment: Fragment) => Promise<Blob | null>;
  clipboard?: { writeText: (text: string) => Promise<void> } | null;
  share?: ((data: ShareData) => Promise<void>) | null;
  canShare?: ((data?: ShareData) => boolean) | null;
  download?: (blob: Blob, filename: string) => void;
  origin?: () => string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const { promise, resolve, reject } = Promise.withResolvers<HTMLImageElement>();
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('No pudimos preparar la imagen del fragmento.'));
  image.src = src;
  return promise;
}

async function renderBlob(fragment: Fragment): Promise<Blob | null> {
  const images = await Promise.all(
    fragment.crops.map(async (crop) => {
      try {
        return (await loadImage(svgDataUri(croppedFragmentPageSvg(fragment, crop)))) as CardImage;
      } catch {
        return null;
      }
    })
  );
  const canvas = renderFragmentCardCanvas(document.createElement('canvas'), fragment, images);
  const { promise, resolve } = Promise.withResolvers<Blob | null>();
  canvas.toBlob((blob) => resolve(blob), 'image/png');
  return promise;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function useFragmentShare(options: { fragment: Ref<Fragment>; deps?: FragmentShareDeps }) {
  const deps = options.deps ?? {};
  const isSharing = ref(false);
  const isDownloading = ref(false);
  const feedback = ref<string | null>(null);
  const feedbackTone = ref<'info' | 'error'>('info');

  function filenameFor(fragment: Fragment): string {
    return `fragmento-${fragment.source.mangaSlug}-${fragment.source.chapterNumber}.png`;
  }

  function notify(message: string, tone: 'info' | 'error' = 'info'): void {
    feedback.value = message;
    feedbackTone.value = tone;
  }

  async function cardBlob(): Promise<Blob | null> {
    try {
      return await (deps.renderBlob ?? renderBlob)(options.fragment.value);
    } catch {
      return null;
    }
  }

  async function downloadCard(): Promise<void> {
    isDownloading.value = true;
    try {
      const blob = await cardBlob();
      if (!blob) {
        notify('No pudimos generar la tarjeta del fragmento.', 'error');
        return;
      }
      if (deps.download) deps.download(blob, filenameFor(options.fragment.value));
      else triggerDownload(blob, filenameFor(options.fragment.value));
      notify('Tarjeta descargada.');
    } finally {
      isDownloading.value = false;
    }
  }

  async function shareCard(): Promise<void> {
    isSharing.value = true;
    try {
      const fragment = options.fragment.value;
      const blob = await cardBlob();
      if (!blob) {
        notify('No pudimos generar la tarjeta del fragmento.', 'error');
        return;
      }
      const file = new File([blob], filenameFor(fragment), { type: 'image/png' });
      const shareFn =
        deps.share ??
        (typeof navigator !== 'undefined' && navigator.share
          ? navigator.share.bind(navigator)
          : null);
      const canShareFn =
        deps.canShare ??
        (typeof navigator !== 'undefined' && navigator.canShare
          ? navigator.canShare.bind(navigator)
          : null);
      const payload: ShareData = {
        files: [file],
        title: `Fragmento de ${fragment.source.mangaTitle}`,
        text: fragment.thought ?? undefined,
      };
      if (shareFn && (!canShareFn || canShareFn(payload))) {
        await shareFn(payload);
        notify('Tarjeta compartida.');
      } else {
        await downloadCard();
      }
    } catch (error) {
      if ((error as { name?: string } | null)?.name !== 'AbortError') {
        notify('No se pudo compartir. Probá descargar la tarjeta.', 'error');
      }
    } finally {
      isSharing.value = false;
    }
  }

  async function copyLink(): Promise<void> {
    try {
      const origin = deps.origin ? deps.origin() : window.location.origin;
      const url = `${origin}${ROUTES.fragment(options.fragment.value.id)}`;
      const clipboard =
        deps.clipboard !== undefined
          ? deps.clipboard
          : typeof navigator !== 'undefined'
            ? navigator.clipboard
            : null;
      if (!clipboard) {
        notify('No pudimos copiar el enlace.', 'error');
        return;
      }
      await clipboard.writeText(url);
      notify('Enlace copiado.');
    } catch {
      notify('No pudimos copiar el enlace.', 'error');
    }
  }

  return {
    isSharing,
    isDownloading,
    feedback,
    feedbackTone,
    shareCard,
    downloadCard,
    copyLink,
  };
}
