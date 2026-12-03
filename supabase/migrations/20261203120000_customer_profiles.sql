-- Customer profiles: a display name and an optional small profile photo per wallet.
-- Private by design: no public directory. The server returns a profile only to its own
-- wallet, and a photo to the shop owner only for a customer who has made a booking.
-- Same access model as the booking tables: row level security enabled with no policies,
-- and no access for the Supabase anon / authenticated roles. Only the server connects.

create table customer_profiles (
  wallet           text primary key check (wallet ~ '^0x[0-9a-f]{40}$'),
  -- chosen by the customer; not identity-verified
  display_name     text not null check (char_length(display_name) between 2 and 60),
  -- re-encoded, metadata-stripped JPEG (at most 256x256, size-limited by the server)
  photo            bytea check (photo is null or octet_length(photo) <= 262144),
  photo_updated_at timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint photo_time_matches check ((photo is null) = (photo_updated_at is null))
);

alter table customer_profiles enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on customer_profiles from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on customer_profiles from authenticated;
  end if;
end $$;
