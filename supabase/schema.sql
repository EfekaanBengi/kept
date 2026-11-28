-- Run in the Supabase SQL editor. It also creates the private "checkins" Storage bucket.

create table if not exists profiles (
  wallet     text primary key,
  nickname   text not null unique check (nickname ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);

create table if not exists auth_nonces (
  nonce      text primary key,
  wallet     text not null,
  expires_at timestamptz not null
);

alter table profiles enable row level security;
alter table auth_nonces enable row level security;

create table if not exists group_meta (
  group_pubkey  text primary key,
  title         text not null,
  task          text not null,
  category      text not null default 'gym',
  cover_url     text,
  is_public     boolean not null,
  creator       text not null,
  metadata_hash text not null,
  created_at    timestamptz not null default now()
);

create table if not exists checkins (
  id           bigint generated always as identity primary key,
  group_pubkey text not null references group_meta(group_pubkey) on delete cascade,
  user_pubkey  text not null,
  day          integer not null,
  photo_path   text not null,
  sha256       text not null,
  phash        text not null,
  verdict      jsonb not null,
  tx_sig       text,
  status       text not null default 'pending' check (status in ('pending', 'confirmed')),
  created_at   timestamptz not null default now(),
  unique (group_pubkey, user_pubkey, day, sha256)
);

-- Retries are allowed while pending; only one attempt per day can be confirmed.
create unique index if not exists checkins_one_confirmed
  on checkins (group_pubkey, user_pubkey, day) where status = 'confirmed';

create index if not exists checkins_group_day on checkins (group_pubkey, day);

-- One row per verification attempt; used to enforce the daily limit.
create table if not exists checkin_attempts (
  id           bigint generated always as identity primary key,
  group_pubkey text not null,
  user_pubkey  text not null,
  day          integer not null,
  created_at   timestamptz not null default now()
);

create index if not exists checkin_attempts_lookup
  on checkin_attempts (group_pubkey, user_pubkey, day);

alter table checkin_attempts enable row level security;

-- Why members flagged a check-in, and the cached AI advice for the moderator.
create table if not exists flag_reasons (
  checkin_pubkey text not null,
  flagger_pubkey text not null,
  reason         text not null check (char_length(reason) between 1 and 200),
  created_at     timestamptz not null default now(),
  primary key (checkin_pubkey, flagger_pubkey)
);

alter table flag_reasons enable row level security;

alter table checkins add column if not exists ai_review jsonb;

-- The API uses the service-role key server-side; keep RLS on and add no public policies.
alter table group_meta enable row level security;
alter table checkins enable row level security;

-- Private bucket for check-in photos.
insert into storage.buckets (id, name, public)
values ('checkins', 'checkins', false)
on conflict (id) do nothing;
