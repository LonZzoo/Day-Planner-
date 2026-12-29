-- Run once: Supabase dashboard → SQL Editor → paste → Run
create table public.planner_kv (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value text not null,
  version integer not null default 1,
  primary key (user_id, key)
);

alter table public.planner_kv enable row level security;

revoke all on public.planner_kv from anon, authenticated;
grant select, insert, update on public.planner_kv to authenticated;

create policy "read own rows"   on public.planner_kv for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own rows"    on public.planner_kv for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own rows" on public.planner_kv for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
