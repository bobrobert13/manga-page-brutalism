/**
 * Tarjeta OG de un comentario (PNG 1200×630) con Satori + resvg.
 *
 * Usa las mismas fuentes self-hosted del sitio en formato `.woff` (Satori no
 * consume los `.woff2` variables) y compone en la estética impresa brutalista
 * existente: papel, tinta, rojo y amarillo con borde grueso.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { COMMENTS_CONFIG } from '@/config/index.config';
import { truncateText } from '@/features/comments/lib/comment-validation';
import type { CommentMeta } from '@/types/comments';

interface CardFont {
  name: string;
  data: Buffer;
  weight: 400 | 700;
  style: 'normal';
}

let cachedFonts: CardFont[] | null = null;

function loadFonts(): CardFont[] {
  if (cachedFonts) return cachedFonts;

  const root = join(process.cwd(), 'node_modules', '@fontsource');
  cachedFonts = [
    {
      name: 'Space Mono',
      data: readFileSync(join(root, 'space-mono/files/space-mono-latin-400-normal.woff')),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Space Mono',
      data: readFileSync(join(root, 'space-mono/files/space-mono-latin-700-normal.woff')),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'Archivo Black',
      data: readFileSync(join(root, 'archivo-black/files/archivo-black-latin-400-normal.woff')),
      weight: 400,
      style: 'normal',
    },
  ];
  return cachedFonts;
}

export interface CommentCardInput {
  meta: CommentMeta;
  mangaTitle: string;
}

export async function renderCommentCard(input: CommentCardInput): Promise<Uint8Array> {
  const { meta, mangaTitle } = input;
  const author = meta.authorName || 'Lector';
  const quote = `“${truncateText(meta.body, COMMENTS_CONFIG.ogQuoteLength)}”`;
  const width = COMMENTS_CONFIG.ogWidth;
  const height = COMMENTS_CONFIG.ogHeight;

  // Satori acepta el árbol de elementos con la forma de ReactNode; el objeto
  // plano evita traer React solo para el servidor.
  const element = {
    type: 'div',
    props: {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#f2ede4',
        color: '#0a0a0a',
        border: '12px solid #0a0a0a',
        padding: '44px 52px',
        fontFamily: 'Space Mono',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '24px',
              width: '100%',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    backgroundColor: '#e63946',
                    color: '#0a0a0a',
                    border: '6px solid #0a0a0a',
                    padding: '8px 18px',
                    fontFamily: 'Archivo Black',
                    fontSize: '34px',
                    lineHeight: 1,
                    letterSpacing: '-0.03em',
                  },
                  children: 'INK/PXL',
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '22px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    maxWidth: '720px',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                  },
                  children: mangaTitle,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column', gap: '18px' },
            children: [
              meta.favoriteChapter
                ? {
                    type: 'div',
                    props: {
                      style: {
                        alignSelf: 'flex-start',
                        backgroundColor: '#ffb703',
                        border: '5px solid #0a0a0a',
                        padding: '6px 16px',
                        fontSize: '22px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                      },
                      children: `Cap. ${meta.favoriteChapter}`,
                    },
                  }
                : null,
              {
                type: 'div',
                props: {
                  style: { fontSize: '34px', fontWeight: 700, lineHeight: 1.35 },
                  children: quote,
                },
              },
            ].filter(Boolean),
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              fontSize: '22px',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: { fontWeight: 700 },
                  children: `— ${author}`,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    backgroundColor: '#0a0a0a',
                    color: '#f2ede4',
                    padding: '6px 14px',
                    fontSize: '16px',
                    letterSpacing: '0.08em',
                  },
                  children: 'COMENTARIO · COMUNIDAD',
                },
              },
            ],
          },
        },
      ],
    },
  };

  const svg = await satori(element as Parameters<typeof satori>[0], {
    width,
    height,
    fonts: loadFonts(),
  });
  const rendered = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: false },
  }).render();

  return rendered.asPng();
}
