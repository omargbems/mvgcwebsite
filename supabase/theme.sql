create table public.year_themes (
  year        int primary key,
  theme       text not null,
  watchword   text,
  anchor_ref  text,
  anchor_text text,
  reveal_at   timestamptz not null
);
create table public.daily_verses (
  verse_date date primary key,
  reference  text not null,
  verse_text text not null
);
alter table public.year_themes enable row level security;
alter table public.daily_verses enable row level security;
revoke all on public.year_themes, public.daily_verses from anon, authenticated;
grant select on public.year_themes, public.daily_verses to anon, authenticated;

create policy "theme visible after reveal" on public.year_themes
  for select using (reveal_at <= now());

create policy "verses up to today, after reveal" on public.daily_verses
  for select using (
    verse_date <= (now() at time zone 'Africa/Lagos')::date
    and exists (select 1 from public.year_themes t
                where t.year = extract(year from verse_date) and t.reveal_at <= now())
  );
