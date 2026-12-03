-- Rate limiting for the Help & Feedback form. Only a keyed hash of the sender's network
-- address and a timestamp are kept: no report text, no email address and no raw address.
-- Same access model as the other tables: row level security on, no policies, no access
-- for the Supabase anon / authenticated roles. Only the server connects.

create table feedback_attempts (
  id          bigint generated always as identity primary key,
  sender_hash text not null,
  created_at  timestamptz not null default now()
);
create index feedback_attempts_sender_idx on feedback_attempts (sender_hash, created_at desc);
create index feedback_attempts_time_idx on feedback_attempts (created_at desc);

alter table feedback_attempts enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on feedback_attempts from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on feedback_attempts from authenticated;
  end if;
end $$;
