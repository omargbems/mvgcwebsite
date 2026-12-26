-- Read-only. Run in the Supabase SQL editor. The site's key is public,
-- so these rules are the only thing protecting your data.

-- 1. Every table should show true.
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;

-- 2. What can visitors do? guest_registrations and guest_registration_events
--    should allow INSERT only for anon: no SELECT, UPDATE or DELETE.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' order by tablename, cmd;

-- 3. Functions visitors can call. security_definer = true ones bypass the rules above.
select p.proname, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
order by p.proname;
