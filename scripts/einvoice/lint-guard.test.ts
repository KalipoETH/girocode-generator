// Belegt, dass der ESLint-Guard für lib/einvoice/** greift (siehe lib/einvoice/eslint-guard.mjs).
// Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/einvoice/lint-guard.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: process.cwd() });
const GUARD_RULES = ['no-restricted-globals', 'no-restricted-imports', 'no-restricted-properties'];

/** Lintet Code so, als läge er unter `filePath`, und liefert nur die Befunde des Guards. */
async function guardFindings(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.severity === 2 && GUARD_RULES.includes(m.ruleId ?? '')).map((m) => m.ruleId as string);
}

const VIOLATIONS: [string, string, string][] = [
  ['fetch', "export const f = () => fetch('/api/x', { method: 'POST', body: 'x' });", 'no-restricted-globals'],
  ['window.fetch', "export const f = () => window.fetch('/api/x');", 'no-restricted-properties'],
  ['globalThis.fetch', "export const f = () => globalThis.fetch('/api/x');", 'no-restricted-properties'],
  ['XMLHttpRequest', 'export const f = () => new XMLHttpRequest();', 'no-restricted-globals'],
  ['navigator.sendBeacon', "export const f = () => navigator.sendBeacon('/api/x', 'x');", 'no-restricted-properties'],
  ['WebSocket', "export const f = () => new WebSocket('wss://example.com');", 'no-restricted-globals'],
  ['@vercel/analytics', "import { track } from '@vercel/analytics';\nexport const f = () => track('x');", 'no-restricted-imports'],
  ['@vercel/analytics/react', "import { Analytics } from '@vercel/analytics/react';\nexport const f = Analytics;", 'no-restricted-imports'],
];

for (const [label, code, rule] of VIOLATIONS) {
  test(`Guard meldet ${label} in lib/einvoice`, async () => {
    assert.deepEqual(await guardFindings(code, 'lib/einvoice/guard-probe.ts'), [rule]);
  });
}

test('Guard gilt nur für lib/einvoice (gleicher Code außerhalb bleibt unbeanstandet)', async () => {
  for (const [, code] of VIOLATIONS) assert.deepEqual(await guardFindings(code, 'lib/guard-probe.ts'), []);
});

test('Ausnahme assets.browser.ts: fetch erlaubt, sendBeacon und Analytics weiterhin verboten', async () => {
  const file = 'lib/einvoice/assets.browser.ts';
  assert.deepEqual(await guardFindings("export const f = () => fetch('/x');", file), []);
  assert.deepEqual(await guardFindings("export const f = () => navigator.sendBeacon('/x', 'y');", file), ['no-restricted-properties']);
  assert.deepEqual(await guardFindings("import { track } from '@vercel/analytics';\nexport const f = track;", file), ['no-restricted-imports']);
});

test('Der vorhandene Code unter lib/einvoice ist frei von Guard-Befunden (und überhaupt lint-sauber)', async () => {
  const dir = join(process.cwd(), 'lib/einvoice');
  const files = readdirSync(dir).filter((f) => /\.(ts|mjs)$/.test(f)).map((f) => join(dir, f));
  assert.ok(files.length >= 12);
  const results = await eslint.lintFiles(files);
  const findings = results.flatMap((r) => r.messages.map((m) => `${r.filePath}:${m.line} ${m.ruleId}`));
  assert.deepEqual(findings, []);
});
