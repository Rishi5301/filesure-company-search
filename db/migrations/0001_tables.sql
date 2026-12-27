-- Up Migration

create extension if not exists fuzzystrmatch;

-- Source of truth: exactly what the imported file says. Only rules that hold for any company belong here;
-- facts about one particular file are checked in scripts/dataset-check.ts.
create table company (
  company_number      text   primary key check (company_number ~ '^[A-Z][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$'),
  name                text   not null check (name <> ''),
  state               text   not null check (state <> ''),
  -- A new status needs a small migration here and the same word in scripts/import.ts; a test checks that both agree.
  status              text   not null check (status in ('Active', 'Amalgamated', 'Strike Off', 'Under Liquidation')),
  incorporated        date   not null,
  paid_up_capital_inr bigint not null check (paid_up_capital_inr >= 0)
);
create index company_name on company (name);  -- "5 companies have this exact name"

create table old_name (
  company_number text not null references company on delete cascade,
  name           text not null check (name <> ''),
  primary key (company_number, name)
);

-- Rebuilt by every import from the tables above, using the rules in src/search/rules.ts.
create table search_name (
  company_number text    not null references company on delete cascade,
  name           text    not null,
  is_current     boolean not null,
  words          text[]  not null check (cardinality(words) > 0),
  primary key (company_number, is_current, name)
);
create unique index one_current_name on search_name (company_number) where is_current;
create index search_name_words on search_name using gin (words);

create table word (
  word  text primary key,
  sound text not null
);

-- Which file was loaded, and with which version of the rules.
create table import_log (
  id            bigint generated always as identity primary key,
  file_sha256   text        not null,
  rules_version text        not null,
  companies     int         not null,
  old_names     int         not null,
  finished_at   timestamptz not null default now()
);

-- Down Migration

drop table import_log, word, search_name, old_name, company;
drop extension fuzzystrmatch;
