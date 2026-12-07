import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { einvoiceGuard } from "./lib/einvoice/eslint-guard.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Datenschutz-Guard: keine Netzwerkzugriffe und keine Analytics in lib/einvoice/**
  ...einvoiceGuard,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
