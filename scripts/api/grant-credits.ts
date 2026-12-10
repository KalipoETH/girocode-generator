/**
 * Verwaltung (bis Stripe angebunden ist): Guthaben für ein Konto buchen.
 *   DATABASE_URL=… node --import ./scripts/einvoice/register.mjs scripts/api/grant-credits.ts <email> <anzahl> <purchase|grant> <ref>
 * `ref` macht die Buchung idempotent (z. B. Rechnungsnummer des Kaufs).
 */
import pg from 'pg';

const [email, amount, reason, ref] = process.argv.slice(2);
if (!email || !amount || !['purchase', 'grant'].includes(reason ?? '') || !ref) {
  console.error('Aufruf: grant-credits.ts <email> <anzahl> <purchase|grant> <ref>');
  process.exit(2);
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL fehlt');
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const acc = await client.query<{ id: string }>('select id from api_accounts where email = $1', [email.toLowerCase()]);
  if (!acc.rows[0]) throw new Error('Konto nicht gefunden');
  const res = await client.query(
    'insert into credit_ledger (account_id, delta, reason, ref) values ($1, $2, $3, $4) on conflict (reason, ref) do nothing',
    [acc.rows[0].id, Number(amount), reason, ref],
  );
  console.log(res.rowCount ? `gebucht: ${amount} (${reason})` : 'bereits gebucht (ref vorhanden)');
} finally {
  await client.end();
}
