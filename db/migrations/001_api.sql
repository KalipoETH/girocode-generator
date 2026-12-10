-- Entwickler-API, Phase 1: Konten, Schlüssel (nur HMAC), Guthaben-Buchungsjournal.
-- Rechnungs- oder GiroCode-Inhalte werden nie gespeichert.

create table if not exists api_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  company text not null,
  country char(2) not null,
  vat_id text,
  b2b_confirmed_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists api_keys (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references api_accounts (id) on delete cascade,
  mode text not null check (mode in ('live', 'test')),
  -- Anzeige-Präfix, z. B. gcg_live_Ab12 (kein Geheimnis)
  prefix text not null,
  -- HMAC-SHA-256(Pepper, Schlüssel) als Hex; der Schlüssel selbst wird nie gespeichert
  hmac text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
create index if not exists api_keys_account_idx on api_keys (account_id);

-- Guthaben als Buchungsjournal: Summe von delta = aktuelles Guthaben.
-- purchase (Stripe, Phase 3), usage (eine E-Rechnung über dem Gratis-Kontingent),
-- grant (Gutschrift), refund (Erstattung), adjustment (Korrektur).
-- ref: Stripe-Checkout-Session bzw. Request-ID – macht jede Buchung idempotent.
create table if not exists credit_ledger (
  id bigint generated always as identity primary key,
  account_id uuid not null references api_accounts (id) on delete restrict,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('purchase', 'usage', 'grant', 'refund', 'adjustment')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (reason, ref)
);
create index if not exists credit_ledger_account_idx on credit_ledger (account_id);

-- Für Phase 3 (Stripe-Webhooks, idempotent über die Ereignis-ID)
create table if not exists stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
