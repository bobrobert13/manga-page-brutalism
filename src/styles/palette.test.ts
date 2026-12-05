import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Contrast guard for the design tokens. It reads the real stylesheet so a token
 * cannot drift back to a value that fails WCAG AA in one of the two themes.
 */

const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');

/**
 * Returns the token-bearing block for `selector`. The selector must be followed
 * by `{` (so mentions inside comments or other rules do not match). The same
 * selector can appear more than once (e.g. `[data-theme="dark"]` also sets
 * `color-scheme`), so it picks the occurrence that declares `--color-*`.
 */
function tokenBlock(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = new RegExp(`${escaped}\\s*\\{`, 'g');

  for (let match = rule.exec(css); match; match = rule.exec(css)) {
    const open = css.indexOf('{', match.index);
    let depth = 0;
    for (let index = open; index < css.length; index += 1) {
      if (css[index] === '{') depth += 1;
      if (css[index] === '}') {
        depth -= 1;
        if (depth === 0) {
          const body = css.slice(open + 1, index);
          if (body.includes('--color-')) return body;
          break;
        }
      }
    }
    rule.lastIndex = match.index + match[0].length;
  }
  throw new Error(`Missing token block: ${selector}`);
}

function token(block: string, name: string): string {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`Missing token ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map(
    (offset) => Number.parseInt(value.slice(offset, offset + 2), 16) / 255
  );
  const linear = channels.map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (light + 0.05) / (dark + 0.05);
}

const theme = tokenBlock('@theme');
const dark = tokenBlock('[data-theme="dark"]');

const light = {
  paper: token(theme, '--color-paper'),
  ink: token(theme, '--color-ink'),
  red: token(theme, '--color-red'),
  yellow: token(theme, '--color-yellow'),
  brandInk: token(theme, '--color-brand-ink'),
  redText: token(theme, '--color-red-text'),
  muted: token(theme, '--color-muted'),
};

const darkTheme = {
  paper: token(dark, '--color-paper'),
  ink: token(dark, '--color-ink'),
  red: token(theme, '--color-red'),
  yellow: token(theme, '--color-yellow'),
  brandInk: token(theme, '--color-brand-ink'),
  redText: token(dark, '--color-red-text'),
  muted: token(dark, '--color-muted'),
};

describe('brand surfaces', () => {
  // Brand surfaces keep their color across themes, so the text on them must be
  // the fixed brand ink — `text-ink`/`text-paper` flip and fail in one theme.
  it.each([
    ['light', light],
    ['dark', darkTheme],
  ])('brand ink is readable on red and yellow in %s', (_name, palette) => {
    expect(contrast(palette.brandInk, palette.red)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.brandInk, palette.yellow)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('informative text', () => {
  it.each([
    ['light', light],
    ['dark', darkTheme],
  ])('red text passes AA on paper in %s', (_name, palette) => {
    expect(contrast(palette.redText, palette.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['light', light],
    ['dark', darkTheme],
  ])('muted text passes AA on paper in %s', (_name, palette) => {
    expect(contrast(palette.muted, palette.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['light', light],
    ['dark', darkTheme],
  ])('body ink passes AAA on paper in %s', (_name, palette) => {
    expect(contrast(palette.ink, palette.paper)).toBeGreaterThanOrEqual(7);
  });
});
