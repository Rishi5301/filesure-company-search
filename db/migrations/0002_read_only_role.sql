-- Up Migration

-- The role the app uses. It has no password here: set one by hand, once per database, before the app can log in.
do $$ begin
  if not exists (select from pg_roles where rolname = 'app_reader') then create role app_reader login; end if;
end $$;
grant usage on schema public to app_reader;
grant select on company, old_name, search_name, word, import_log to app_reader;
-- On the role, because Neon's pooler does not support SET per connection.
alter role app_reader set statement_timeout = '3s';

-- Down Migration

drop owned by app_reader;
drop role app_reader;
