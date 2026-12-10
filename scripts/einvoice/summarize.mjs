// Fasst die Rohberichte aus out/einvoice/reports/<option>/ zusammen.
// Schreibt out/einvoice/reports/summary.md + summary.json und endet mit Exit-Code 1,
// wenn für Option A oder die API-Ausgaben (api) irgendeine Prüfung nicht bestanden ist
// (Option B ist nur Gegenprobe).
//   node scripts/einvoice/summarize.mjs a b
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(process.cwd(), 'out/einvoice');
const options = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b'];
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const decode = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

function kosit(dir, name) {
  const xml = read(join(dir, 'kosit', `${name}.xrechnung-cii-report.xml`));
  if (!xml) return { status: 'missing', messages: [] };
  const status = /<rep:accept\b/.test(xml) ? 'acceptable' : /<rep:reject\b/.test(xml) ? 'reject' : 'unknown';
  const messages = [...xml.matchAll(/<rep:message\b[^>]*level="([^"]+)"[^>]*code="([^"]*)"[^>]*>([\s\S]*?)<\/rep:message>/g)].map(
    (m) => `${m[1]} ${m[2]}: ${decode(m[3]).trim()}`,
  );
  return { status, messages };
}

function schematron(dir, name) {
  const svrl = read(join(dir, 'schematron', `${name}.svrl.xml`));
  if (!svrl) return { status: 'missing', messages: [read(join(dir, 'schematron', `${name}.log`)).trim()].filter(Boolean) };
  const failed = [...svrl.matchAll(/<svrl:failed-assert\b([^>]*)>([\s\S]*?)<\/svrl:failed-assert>/g)].map((m) => {
    const id = /\bid="([^"]*)"/.exec(m[1])?.[1] ?? '?';
    const flag = /\bflag="([^"]*)"/.exec(m[1])?.[1] ?? 'fatal';
    const txt = /<svrl:text>([\s\S]*?)<\/svrl:text>/.exec(m[2])?.[1] ?? '';
    return { id, flag, text: decode(txt).trim() };
  });
  const fatal = failed.filter((f) => f.flag !== 'warning');
  return { status: fatal.length ? 'invalid' : 'valid', messages: failed.map((f) => `${f.flag} ${f.id}: ${f.text}`) };
}

function xsd(dir, name, kind) {
  const txt = read(join(dir, 'xsd', `${name}.${kind}.txt`)).trim();
  if (!txt) return { status: 'missing', messages: [] };
  const lines = txt.split('\n');
  return { status: lines[0] === 'VALID' ? 'valid' : 'invalid', messages: lines.filter((l) => l !== 'VALID') };
}

function verapdf(dir, name) {
  const xml = read(join(dir, 'verapdf', `${name}.xml`));
  if (!xml) return { status: 'missing', messages: [read(join(dir, 'verapdf', `${name}.log`)).trim()].filter(Boolean) };
  const compliant = /isCompliant="true"/.test(xml);
  const profile = /profileName="([^"]*)"/.exec(xml)?.[1] ?? '?';
  const failedRules = [...xml.matchAll(/<rule\b([^>]*)status="failed"([^>]*)>([\s\S]*?)<\/rule>/g)].map((m) => {
    const attrs = m[1] + m[2];
    const clause = /clause="([^"]*)"/.exec(attrs)?.[1];
    const test = /testNumber="([^"]*)"/.exec(attrs)?.[1];
    const desc = /<description>([\s\S]*?)<\/description>/.exec(m[3])?.[1] ?? '';
    return `${clause}-${test}: ${decode(desc).trim()}`;
  });
  return { status: compliant ? 'compliant' : 'not compliant', profile, messages: failedRules };
}

function mustang(dir, name) {
  const xml = read(join(dir, 'mustang', `${name}.xml`));
  if (!xml) return { status: 'missing', messages: [read(join(dir, 'mustang', `${name}.log`)).trim().slice(-2000)].filter(Boolean) };
  const statuses = [...xml.matchAll(/<summary status="([a-z]+)"\/>/g)].map((m) => m[1]);
  // letzte Summary = Gesamtergebnis (pdf, xml, gesamt)
  const status = statuses.at(-1) ?? 'unknown';
  const messages = [...xml.matchAll(/<(error|warning|notice)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(
    (m) => `${m[1]}: ${decode(m[2]).replace(/\s+/g, ' ').trim()}`,
  );
  return { status, sections: statuses, messages };
}

const results = {};
let ok = true;
for (const opt of options) {
  const dir = join(root, 'reports', opt);
  const inDir = join(root, opt);
  if (!existsSync(inDir)) continue;
  const names = readdirSync(inDir)
    .filter((f) => f.endsWith('.pdf'))
    .map((f) => f.replace(/\.pdf$/, ''))
    .sort();
  results[opt] = {};
  for (const n of names) {
    const r = {
      kosit: kosit(dir, n),
      schematron: schematron(dir, n),
      xsdCen: xsd(dir, n, 'cen-d16b'),
      xsdFacturX: xsd(dir, n, 'facturx-en16931'),
      verapdf: verapdf(dir, n),
      mustang: mustang(dir, n),
    };
    results[opt][n] = r;
    const pass =
      r.kosit.status === 'acceptable' &&
      r.schematron.status === 'valid' &&
      r.xsdCen.status === 'valid' &&
      r.xsdFacturX.status === 'valid' &&
      r.verapdf.status === 'compliant' &&
      r.mustang.status === 'valid';
    r.pass = pass;
    if ((opt === 'a' || opt === 'api') && !pass) ok = false;
  }
}

const label = { a: 'Option A (eigener Builder)', b: 'Option B (@e-invoice-eu/core, Gegenprobe)', api: 'API-Ausgaben (POST /v1/einvoice)' };
let md = '# E-Rechnung – Validierungsergebnisse\n\n';
for (const [opt, files] of Object.entries(results)) {
  md += `## ${label[opt] ?? opt}\n\n| Datei | KoSIT (XRechnung-CII) | CEN-Schematron (factur-x.xml) | XSD CEN D16B | XSD Factur-X EN16931 | veraPDF 3b | Mustang |\n|---|---|---|---|---|---|---|\n`;
  for (const [n, r] of Object.entries(files)) {
    md += `| ${n} | ${r.kosit.status} | ${r.schematron.status} | ${r.xsdCen.status} | ${r.xsdFacturX.status} | ${r.verapdf.status} | ${r.mustang.status} |\n`;
  }
  md += '\n';
  for (const [n, r] of Object.entries(files)) {
    const all = Object.entries(r)
      .filter(([k, v]) => k !== 'pass' && v.messages?.length)
      .map(([k, v]) => `- **${k}**\n${v.messages.map((m) => `  - ${m}`).join('\n')}`);
    if (all.length) md += `### Meldungen ${n}\n\n${all.join('\n')}\n\n`;
  }
}
writeFileSync(join(root, 'reports', 'summary.md'), md);
writeFileSync(join(root, 'reports', 'summary.json'), JSON.stringify(results, null, 2));
console.log(md);
if (!ok) {
  console.error('Option A oder API: mindestens eine Prüfung nicht bestanden.');
  process.exit(1);
}
