-- The cloud for Ali and Jasmine's Wicked Adventure. Run once in the SQL editor of a Supabase project.
-- The table cannot be read or listed from outside; the two functions only ever touch the one row whose long id the caller already knows.
create table if not exists public.souls (id text primary key check (id ~ '^[0-9a-f]{64}$'), rev bigint not null default 1, data text not null check (length(data) < 1500000), at timestamptz not null default now());
alter table public.souls enable row level security;
revoke all on public.souls from anon, authenticated;
create or replace function public.soul_get(p_id text) returns table (rev bigint, data text) language sql security definer set search_path = '' as $$ select s.rev, s.data from public.souls s where s.id = p_id $$;
-- Writes only when nobody else has written since; gives back the new number, or 0 when somebody has.
create or replace function public.soul_put(p_id text, p_rev bigint, p_data text) returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint; begin
  if p_rev = 0 then insert into public.souls (id, data) values (p_id, p_data) on conflict do nothing returning rev into r;
  else update public.souls set rev = rev + 1, data = p_data, at = now() where id = p_id and rev = p_rev returning rev into r; end if;
  return coalesce(r, 0); end $$;
revoke execute on function public.soul_get(text), public.soul_put(text, bigint, text) from public;
grant execute on function public.soul_get(text), public.soul_put(text, bigint, text) to anon;
