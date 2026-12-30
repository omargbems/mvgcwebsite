create table public.gifts (
  reference   text primary key,
  fund        text not null check (fund in ('development','growth','tithe','offering')),
  amount_kobo bigint not null check (amount_kobo > 0),
  name        text not null,
  email       text not null,
  phone       text,
  status      text not null default 'pending' check (status in ('pending','paid')),
  channel     text,
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);
alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;
grant select, insert, update on public.gifts to service_role;
-- Only super admins can read giving records.
grant select on public.gifts to authenticated;
create policy "gifts: super admin reads" on public.gifts
  for select to authenticated using (public.is_super_admin());
