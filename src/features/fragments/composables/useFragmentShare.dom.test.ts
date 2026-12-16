import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { Fragment } from '@/types/fragments';
import { useFragmentShare, type FragmentShareDeps } from './useFragmentShare';

const FRAGMENT: Fragment = {
  id: 'f 1',
  author: { id: 'u1', handle: 'guts', name: 'Guts', avatarUrl: null },
  source: {
    mangaSlug: 'berserk',
    mangaTitle: 'Berserk',
    chapterNumber: 374,
    chapterTitle: 'El fin de un viaje',
    coverColor: '1a0a0a',
    coverPattern: 'cross',
    acronym: 'BK',
    pageCount: 18,
  },
  layout: 'vertical',
  thought: 'Una página brutal.',
  visibility: 'public',
  crops: [{ page: 2, x: 0.1, y: 0.15, width: 0.8, height: 0.5 }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function deps(overrides: Partial<FragmentShareDeps> = {}): FragmentShareDeps {
  return {
    renderBlob: vi.fn().mockResolvedValue(new Blob(['png'])),
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    share: vi.fn().mockResolvedValue(undefined),
    canShare: vi.fn().mockReturnValue(true),
    download: vi.fn(),
    origin: () => 'https://inkpxl.test',
    ...overrides,
  };
}

describe('useFragmentShare', () => {
  it('uses Web Share with the generated PNG card file', async () => {
    const d = deps();
    const share = useFragmentShare({ fragment: ref(FRAGMENT), deps: d });

    await share.shareCard();

    expect(d.canShare).toHaveBeenCalled();
    expect(d.share).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Fragmento de Berserk',
        text: 'Una página brutal.',
        files: [expect.any(File)],
      })
    );
    expect(share.feedback.value).toBe('Tarjeta compartida.');
    expect(share.isSharing.value).toBe(false);
  });

  it('falls back to download when native share is unavailable or rejects', async () => {
    const download = vi.fn();
    const fallback = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({ share: null, download }),
    });
    await fallback.shareCard();
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'fragmento-berserk-374.png');

    const rejected = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({
        share: vi.fn().mockRejectedValue(new Error('cancel')),
        download,
      }),
    });
    await rejected.shareCard();
    expect(rejected.feedbackTone.value).toBe('error');

    const aborted = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({
        share: vi
          .fn()
          .mockRejectedValue(Object.assign(new Error('cancel'), { name: 'AbortError' })),
        download,
      }),
    });
    await aborted.shareCard();
    expect(aborted.feedback.value).toBeNull();
    expect(aborted.feedbackTone.value).toBe('info');
  });

  it('downloads the card and reports missing blob', async () => {
    const download = vi.fn();
    const ok = useFragmentShare({ fragment: ref(FRAGMENT), deps: deps({ download }) });
    await ok.downloadCard();
    expect(download).toHaveBeenCalled();
    expect(ok.feedback.value).toBe('Tarjeta descargada.');

    const missing = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({ renderBlob: vi.fn().mockResolvedValue(null) }),
    });
    await missing.downloadCard();
    expect(missing.feedbackTone.value).toBe('error');
  });

  it('copies the public fragment link and handles clipboard failures', async () => {
    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
    const ok = useFragmentShare({ fragment: ref(FRAGMENT), deps: deps({ clipboard }) });
    await ok.copyLink();
    expect(clipboard.writeText).toHaveBeenCalledWith('https://inkpxl.test/fragmento/f%201');
    expect(ok.feedback.value).toBe('Enlace copiado.');

    const noClipboard = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({ clipboard: null }),
    });
    await noClipboard.copyLink();
    expect(noClipboard.feedbackTone.value).toBe('error');

    const broken = useFragmentShare({
      fragment: ref(FRAGMENT),
      deps: deps({ clipboard: { writeText: vi.fn().mockRejectedValue(new Error('nope')) } }),
    });
    await broken.copyLink();
    expect(broken.feedbackTone.value).toBe('error');
  });

  it('works with the default browser implementations', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    const canShareSpy = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'share', { value: shareSpy, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: canShareSpy, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });

    const createElement = document.createElement.bind(document);
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => null),
      toBlob: vi.fn((cb: (blob: Blob | null) => void) => cb(new Blob(['png']))),
    };
    const appended: HTMLElement[] = [];
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      if (tag === 'canvas') return canvas as unknown as HTMLCanvasElement;
      const el = createElement(tag);
      if (tag === 'a') {
        vi.spyOn(el as HTMLAnchorElement, 'click').mockImplementation(() => {});
        appended.push(el as HTMLElement);
      }
      return el;
    }) as typeof document.createElement);
    vi.spyOn(document.body, 'appendChild').mockImplementation(((node: Node) => {
      if (node instanceof HTMLElement) appended.push(node);
      return node;
    }) as typeof document.body.appendChild);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:card');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const share = useFragmentShare({ fragment: ref(FRAGMENT) });
    await share.shareCard();
    expect(shareSpy).toHaveBeenCalled();
    expect(share.feedback.value).toBe('Tarjeta compartida.');

    canShareSpy.mockReturnValue(false);
    await share.shareCard();
    expect(share.feedback.value).toBe('Tarjeta descargada.');

    await share.copyLink();
    expect(share.feedback.value).toBe('Enlace copiado.');
  });
});
