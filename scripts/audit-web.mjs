#!/usr/bin/env node
/**
 * Web quality guardrail — runs Lighthouse against the production preview for the
 * five routes that represent the site. Results land in `.audit-tmp/` so two runs
 * (before/after a change) can be compared with the same conditions.
 *
 * Usage:
 *   npm run build
 *   npx astro preview --port 4323
 *   npm run audit:web
 */
import { mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const BASE_URL = process.env.AUDIT_BASE_URL ?? 'http://localhost:4323';
const OUT_DIR = '.audit-tmp';
const ROUTES = [
  { name: 'home', path: '/' },
  { name: 'catalogo', path: '/catalogo' },
  { name: 'detail', path: '/titulo/berserk' },
  { name: 'viewer', path: '/titulo/berserk/374' },
  { name: 'login', path: '/login' },
];
const CATEGORIES = 'performance,accessibility,best-practices,seo';

async function assertPreviewIsUp() {
  try {
    const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`status ${response.status}`);
  } catch {
    console.error(`\nNo preview server at ${BASE_URL}.`);
    console.error('Start it first:  npm run build && npx astro preview --port 4323\n');
    process.exit(1);
  }
}

function auditRoute({ name, path }) {
  const outPath = join(OUT_DIR, `lh-${name}.json`);
  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    [
      '--no-install',
      'lighthouse',
      `${BASE_URL}${path}`,
      '--output=json',
      `--output-path=${outPath}`,
      '--chrome-flags=--headless=new --no-sandbox',
      '--quiet',
      `--only-categories=${CATEGORIES}`,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' }
  );
  if (result.status !== 0) {
    console.error(`\nLighthouse failed for ${path} (exit ${result.status}).`);
    process.exit(1);
  }
}

function summarize(name) {
  const report = JSON.parse(readFileSync(join(OUT_DIR, `lh-${name}.json`), 'utf8'));
  return Object.entries(report.categories)
    .map(([key, value]) => `${key}=${Math.round((value.score ?? 0) * 100)}`)
    .join(' ');
}

async function main() {
  await assertPreviewIsUp();
  if (!existsSync(OUT_DIR)) await mkdir(OUT_DIR, { recursive: true });

  for (const route of ROUTES) {
    process.stdout.write(`auditing ${route.path} … `);
    auditRoute(route);
    console.info(summarize(route.name));
  }

  console.info(`\nReports written to ${OUT_DIR}/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
