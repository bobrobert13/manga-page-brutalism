/**
 * Tarjeta OG de un fragmento (PNG 1200×630) con Satori + resvg.
 *
 * Reutiliza la estética impresa del sitio y rasteriza cada recorte de página
 * con resvg antes de incrustarlo en la tarjeta, igual que las tarjetas de
 * comentarios.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { inflateSync } from 'node:zlib';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { FRAGMENTS_CONFIG } from '@/config/index.config';
import { croppedFragmentPageSvg } from '@/features/fragments/lib/fragment-crops';
import { computeCollageLayout } from '@/features/fragments/lib/fragment-card';
import type { Fragment } from '@/types/fragments';

interface CardFont {
  name: string;
  data: Buffer;
  weight: 400 | 700;
  style: 'normal';
}

let cachedFonts: CardFont[] | null = null;
let cachedTtfFonts: string[] | null = null;

/** Convierte WOFF1 (zlib) a TTF porque resvg solo rasteriza fuentes sfnt. */
function woffToTtf(woff: Buffer): Buffer {
  if (woff.toString('ascii', 0, 4) !== 'wOFF') return woff;
  const flavor = woff.readUInt32BE(4);
  const numTables = woff.readUInt16BE(12);
  const tables: { tag: Buffer; checksum: number; data: Buffer }[] = [];
  for (let index = 0; index < numTables; index += 1) {
    const base = 44 + index * 20;
    const tag = Buffer.from(woff.subarray(base, base + 4));
    const offset = woff.readUInt32BE(base + 4);
    const compLength = woff.readUInt32BE(base + 8);
    const origLength = woff.readUInt32BE(base + 12);
    const checksum = woff.readUInt32BE(base + 16);
    const raw = woff.subarray(offset, offset + compLength);
    tables.push({
      tag,
      checksum,
      data: compLength < origLength ? inflateSync(raw) : Buffer.from(raw),
    });
  }
  tables.sort((a, b) => a.tag.compare(b.tag));

  const headerSize = 12 + numTables * 16;
  const records: { tag: Buffer; checksum: number; offset: number; data: Buffer }[] = [];
  let cursor = headerSize;
  for (const table of tables) {
    const padded = Buffer.alloc((table.data.length + 3) & ~3);
    table.data.copy(padded);
    records.push({ ...table, offset: cursor });
    cursor += padded.length;
  }

  const out = Buffer.alloc(cursor);
  out.writeUInt32BE(flavor, 0);
  out.writeUInt16BE(numTables, 4);
  const entrySelector = Math.floor(Math.log2(numTables));
  const searchRange = 2 ** entrySelector * 16;
  out.writeUInt16BE(searchRange, 6);
  out.writeUInt16BE(entrySelector, 8);
  out.writeUInt16BE(numTables * 16 - searchRange, 10);
  records.forEach((record, index) => {
    const base = 12 + index * 16;
    record.tag.copy(out, base);
    out.writeUInt32BE(record.checksum, base + 4);
    out.writeUInt32BE(record.offset, base + 8);
    out.writeUInt32BE(record.data.length, base + 12);
    record.data.copy(out, record.offset);
  });
  return out;
}

function ttfFontFiles(): string[] {
  if (cachedTtfFonts) return cachedTtfFonts;
  const dir = mkdtempSync(join(tmpdir(), 'inkpxl-fonts-'));
  cachedTtfFonts = fontFiles().map((file) => {
    const target = join(dir, `${basename(file, '.woff')}.ttf`);
    writeFileSync(target, woffToTtf(readFileSync(file)));
    return target;
  });
  return cachedTtfFonts;
}

function fontFiles(): string[] {
  const root = join(process.cwd(), 'node_modules', '@fontsource');
  return [
    join(root, 'space-mono/files/space-mono-latin-400-normal.woff'),
    join(root, 'space-mono/files/space-mono-latin-700-normal.woff'),
    join(root, 'archivo-black/files/archivo-black-latin-400-normal.woff'),
  ];
}

function loadFonts(): CardFont[] {
  if (cachedFonts) return cachedFonts;
  cachedFonts = [
    {
      name: 'Space Mono',
      data: readFileSync(fontFiles()[0]),
      weight: 400,
      style: 'normal',
    },
    {
      name: 'Space Mono',
      data: readFileSync(fontFiles()[1]),
      weight: 700,
      style: 'normal',
    },
    {
      name: 'Archivo Black',
      data: readFileSync(fontFiles()[2]),
      weight: 400,
      style: 'normal',
    },
  ];
  return cachedFonts;
}

function truncateThought(thought: string): string {
  const limit = FRAGMENTS_CONFIG.ogThoughtLength;
  return thought.length > limit ? `${thought.slice(0, limit - 1).trimEnd()}…` : thought;
}

function renderCropPng(fragment: Fragment, index: number): string {
  const crop = fragment.crops[index];
  const svg = croppedFragmentPageSvg(fragment, crop);
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: 480 },
    font: { fontFiles: ttfFontFiles(), loadSystemFonts: false },
  })
    .render()
    .asPng();
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
}

export async function renderFragmentOgCard(fragment: Fragment): Promise<Uint8Array> {
  const width = FRAGMENTS_CONFIG.ogWidth;
  const height = FRAGMENTS_CONFIG.ogHeight;
  const innerWidth = width - 2 * 44 - 24;
  const layout = computeCollageLayout(fragment.crops, fragment.layout, innerWidth);
  const collageHeight = fragment.thought ? 292 : 356;
  const scale = Math.min(1, innerWidth / layout.width, collageHeight / layout.height);
  const images = fragment.crops.map((_, index) => renderCropPng(fragment, index));
  const title = `${fragment.source.mangaTitle} — Cap. ${fragment.source.chapterNumber}`;

  const tiles = {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: fragment.layout === 'horizontal' ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: `${Math.round(FRAGMENTS_CONFIG.exportGap * 0.7)}px`,
        width: '100%',
        height: `${collageHeight}px`,
        overflow: 'hidden',
      },
      children: layout.tiles.map((tile) => ({
        type: 'img',
        props: {
          src: images[tile.cropIndex],
          width: Math.max(24, Math.round(tile.width * scale)),
          height: Math.max(24, Math.round(tile.height * scale)),
          style: { border: '5px solid #0a0a0a', objectFit: 'cover' },
        },
      })),
    },
  };

  const element = {
    type: 'div',
    props: {
      style: {
        width: `${width}px`,
        height: `${height}px`,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#f2ede4',
        color: '#0a0a0a',
        border: '12px solid #0a0a0a',
        padding: '36px 44px',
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
              gap: '20px',
              width: '100%',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    backgroundColor: '#ffb703',
                    color: '#0a0a0a',
                    border: '5px solid #0a0a0a',
                    padding: '6px 16px',
                    fontFamily: 'Archivo Black',
                    fontSize: '28px',
                    lineHeight: 1,
                    letterSpacing: '-0.02em',
                  },
                  children: 'FRAGMENTO',
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '20px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                    maxWidth: '720px',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    textAlign: 'right',
                  },
                  children: title,
                },
              },
            ],
          },
        },
        tiles,
        {
          type: 'div',
          props: {
            style: { display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' },
            children: [
              fragment.thought
                ? {
                    type: 'div',
                    props: {
                      style: { fontSize: '26px', fontWeight: 700, lineHeight: 1.35 },
                      children: `“${truncateThought(fragment.thought)}”`,
                    },
                  }
                : null,
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontSize: '19px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: { style: { fontWeight: 700 }, children: `@${fragment.author.handle}` },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          backgroundColor: '#0a0a0a',
                          color: '#f2ede4',
                          padding: '5px 12px',
                          fontSize: '14px',
                          letterSpacing: '0.08em',
                        },
                        children: 'FRAGMENTO · INK/PXL',
                      },
                    },
                  ],
                },
              },
            ].filter(Boolean),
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
