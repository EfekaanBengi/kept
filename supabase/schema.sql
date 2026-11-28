-- Run in the Supabase SQL editor. Also create a private Storage bucket named "checkins".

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
  created_at   timestamptz not null default now(),
  unique (group_pubkey, user_pubkey, day)
);

create index if not exists checkins_group_day on checkins (group_pubkey, day);

-- The API uses the service-role key server-side; keep RLS on and add no public policies.
alter table group_meta enable row level security;
alter table checkins enable row level security;
