-- Up Migration

-- The role the app uses. Its first password is random and nobody knows it: replace it in the Neon console
-- (Roles, app_reader, Reset password), which only works for a role that already has one. See docs/production-setup.md.
do $$ begin
  if not exists (select from pg_roles where rolname = 'app_reader') then
    execute format('create role app_reader login password %L', 'Aa1-' || gen_random_uuid() || gen_random_uuid());
  end if;
end $$;
grant usage on schema public to app_reader;
grant select on company, old_name, search_name, word, import_log to app_reader;
-- On the role, because Neon's pooler does not support SET per connection.
alter role app_reader set statement_timeout = '3s';

-- Down Migration

grant app_reader to current_user with inherit true, set true; -- without it, only a superuser may run the next line
drop owned by app_reader;
drop role app_reader;
