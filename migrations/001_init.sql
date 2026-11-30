create table if not exists users (
  id serial primary key,
  username text not null unique,
  display_name text not null,
  pin text not null,
  role text not null check (role in ('taster', 'superuser')),
  created_at timestamptz not null default now()
);

create table if not exists night_settings (
  id integer primary key check (id = 1),
  title text not null default 'Christmas Whiskey Night',
  scores_revealed_at timestamptz
);

create table if not exists tasting_rounds (
  id serial primary key,
  title text not null,
  true_distillery text not null,
  true_age text not null,
  true_strength text not null,
  is_active boolean not null default false,
  bottle_revealed_at timestamptz,
  reveal_token text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists reviews (
  id serial primary key,
  round_id integer not null references tasting_rounds(id) on delete cascade,
  user_id integer not null references users(id) on delete cascade,
  distillery text not null,
  age text not null,
  strength text not null,
  tasting_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, user_id)
);

create index if not exists reviews_round_id_idx on reviews(round_id);
create index if not exists tasting_rounds_active_idx on tasting_rounds(is_active);