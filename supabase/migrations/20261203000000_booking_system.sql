-- NaiKiDukaan booking system schema.
-- Works on Supabase (Postgres) and on any plain Postgres 14+.
--
-- Access model: every table has row level security ENABLED with NO policies and all
-- privileges revoked from the Supabase "anon" and "authenticated" roles, so nobody can
-- read or write these tables through the Supabase REST/GraphQL API or a public key.
-- Only the server (api/ functions) connects, with the private DATABASE_URL, and it
-- enforces who may see or change each booking.

create type booking_status as enum (
  'awaiting_payment',       -- slot held for a short time, payment not verified yet
  'awaiting_confirmation',  -- payment verified, waiting for the shop to confirm
  'confirmed',
  'declined',
  'cancelled',
  'completed'
);

create type payment_status as enum ('pending', 'paid', 'refund_pending', 'refunded', 'failed');

-- One-time sign-in challenges (a server-issued nonce per wallet sign-in).
create table auth_nonces (
  nonce       text primary key,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);

create table bookings (
  id                    text primary key,
  customer_wallet       text not null check (customer_wallet ~ '^0x[0-9a-f]{40}$'),
  customer_name         text not null check (char_length(customer_name) between 2 and 60),
  -- price snapshot from the server-side catalogue: [{serviceId, name, qty, unitUnits}]
  items                 jsonb not null,
  -- USDC base units (6 decimals)
  total_units           bigint not null check (total_units > 0),
  -- appointment start as an absolute instant; shown to people in Asia/Kolkata (IST)
  slot_start            timestamptz not null,
  booking_status        booking_status not null default 'awaiting_payment',
  payment_status        payment_status not null default 'pending',
  hold_expires_at       timestamptz,
  -- hash the customer reported; kept so a not-yet-mined payment can be re-checked
  submitted_tx_hash     text check (submitted_tx_hash ~ '^0x[0-9a-f]{64}$'),

  -- verified payment (set only after the chain check passed)
  payment_tx_hash       text unique check (payment_tx_hash ~ '^0x[0-9a-f]{64}$'),
  payer_wallet          text check (payer_wallet ~ '^0x[0-9a-f]{40}$'),
  paid_units            bigint,
  paid_at               timestamptz,   -- block time of the payment
  payment_block         bigint,

  -- merchant decision
  decided_at            timestamptz,
  decided_by            text,
  decision_note         text,
  cancel_reason         text,

  -- verified refund (set only after the chain check passed)
  refund_tx_hash        text unique check (refund_tx_hash ~ '^0x[0-9a-f]{64}$'),
  refund_units          bigint,
  refund_to             text,
  refunded_at           timestamptz,   -- block time of the refund
  refund_block          bigint,
  refund_processed_by   text,
  refund_recorded_at    timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  -- paid / refund states must carry their verified transaction
  constraint paid_needs_tx check (
    payment_status in ('pending', 'failed') or payment_tx_hash is not null
  ),
  constraint refunded_needs_tx check (
    payment_status <> 'refunded' or refund_tx_hash is not null
  )
);

-- Double-booking guard: at most one live booking per slot. Held, awaiting, confirmed and
-- completed bookings occupy the slot; declined and cancelled ones release it. Two people
-- racing for the same slot cannot both insert: the second insert fails on this index.
create unique index bookings_one_live_per_slot
  on bookings (slot_start)
  where booking_status in ('awaiting_payment', 'awaiting_confirmation', 'confirmed', 'completed');

create index bookings_customer_idx on bookings (customer_wallet, created_at desc);
create index bookings_status_idx on bookings (booking_status, payment_status);

-- In-app notifications for customers (shown in My Bookings).
create table notifications (
  id          bigint generated always as identity primary key,
  wallet      text not null check (wallet ~ '^0x[0-9a-f]{40}$'),
  booking_id  text not null references bookings (id) on delete cascade,
  kind        text not null,
  message     text not null,
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);
create index notifications_wallet_idx on notifications (wallet, created_at desc);

-- Deny-by-default for the Supabase client roles.
alter table auth_nonces   enable row level security;
alter table bookings      enable row level security;
alter table notifications enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on auth_nonces, bookings, notifications from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on auth_nonces, bookings, notifications from authenticated;
  end if;
end $$;
