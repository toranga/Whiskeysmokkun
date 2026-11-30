create table if not exists auth_throttle (
  bucket_key text primary key,
  fail_count integer not null default 0,
  window_start timestamptz not null default now()
);