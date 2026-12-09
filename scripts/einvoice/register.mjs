// Lädt TypeScript-Module aus lib/einvoice in Node ohne Build-Schritt.
// Node (>= 22.18 / 24) entfernt Typen selbst, verlangt aber Dateiendungen bei
// relativen Imports. lib/einvoice nutzt – wie der übrige Next.js-Code – Imports
// ohne Endung; dieser Hook ergänzt ".ts" bzw. "/index.ts".
// Aufruf: node --import ./scripts/einvoice/register.mjs <skript.ts>
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const relative = specifier.startsWith('./') || specifier.startsWith('../');
    if (relative && context.parentURL && !/\.(c|m)?(j|t)sx?$|\.json$/.test(specifier)) {
      for (const suffix of ['.ts', '/index.ts']) {
        const url = new URL(specifier + suffix, context.parentURL);
        if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
