-- Phone notifications (run after setup.sql). The function in functions/remind does the sending.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists pgcrypto with schema extensions;

create table public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'Africa/Cairo',
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;
grant all on public.push_subs to service_role;
create policy "own devices" on public.push_subs for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Server only: no policies, so signed-in users and visitors can't read these.
create table public.push_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  date text not null,
  sent_at timestamptz not null
);
create table public.push_config (
  id integer primary key check (id = 1),
  public_key text,
  private_key text,
  cron_secret text not null
);
alter table public.push_state enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_state, public.push_config from anon, authenticated;
grant all on public.push_state, public.push_config to service_role;
insert into public.push_config (id, cron_secret) values (1, encode(extensions.gen_random_bytes(32), 'hex'));

select cron.schedule('planner-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://cwycolqapdwwqkoqkuye.supabase.co/functions/v1/remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select cron_secret from public.push_config where id = 1)),
    body := '{"action":"run"}'::jsonb
  );
$$);
