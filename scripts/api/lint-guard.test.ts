/**
 * Belegt den Datenschutz-Guard der Entwickler-API (lib/api/eslint-guard.mjs): Der ESLint-Lauf
 * in der CI muss jedes direkte Logging (console.*, process.stdout/stderr) und Analytics in
 * app/api/v1/**, lib/api/** und lib/qrSvg.ts als Fehler melden – außer im Logger lib/api/log.ts.
 * Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/api/lint-guard.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: process.cwd() });

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => m.ruleId ?? 'parse');
}

const CASES: [string, string][] = [
  ['console.log', 'export function f(body: string) { console.log(body); }'],
  ['console.error', 'export function f(e: unknown) { console.error(e); }'],
  ['process.stdout.write', "export function f(b: string) { process.stdout.write(b + '\\n'); }"],
  ['process.stderr.write', "export function f(b: string) { process.stderr.write(b + '\\n'); }"],
  ['Analytics-Import', "import { track } from '@vercel/analytics';\nexport const t = track;"],
];

for (const file of ['lib/api/handlers.ts', 'app/api/v1/girocode/route.ts', 'lib/qrSvg.ts']) {
  for (const [name, code] of CASES) {
    test(`API-Guard meldet ${name} in ${file}`, async () => {
      const ids = await ruleIds(code, file);
      assert.ok(
        ids.some((id) => ['no-console', 'no-restricted-properties', 'no-restricted-imports'].includes(id)),
        `erwartet Verstoß, erhalten: ${ids.join(', ') || '(keiner)'}`,
      );
    });
  }
}

test('Logger lib/api/log.ts darf process.stdout verwenden', async () => {
  const ids = await ruleIds("export function f(l: string) { process.stdout.write(l + '\\n'); }", 'lib/api/log.ts');
  assert.ok(!ids.includes('no-restricted-properties'), ids.join(', '));
});

test('Guard gilt nicht für die übrige Website', async () => {
  const ids = await ruleIds('export function f(x: string) { console.log(x); }', 'components/Example.tsx');
  assert.ok(!ids.includes('no-console'), ids.join(', '));
});
