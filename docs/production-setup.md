# Setting up the production database

**Status: done on 28 Dec 2026.** Both migrations are applied, all 600 companies and 90 previous names are loaded, every check passed, and the live site connects as `app_reader`, the role that can only read. The guide stays for the next time, for example a new database. For new data, only steps 1, 3 and 4 are needed.

**Rules for secrets**

- Use your own terminal window, not Claude Code: what runs there ends up in the published chats.
- Copy addresses with the copy button, without showing them. Never paste one into a chat, a file or a command.
- Two addresses are involved. The **owner** address can change everything and is only for steps 1 to 4. The **app_reader** address is the only one that goes to Vercel.

## 1. Give the terminal the owner address

In Neon: project `filesure-company-search`, **Connect**. Choose branch `production`, database `neondb`, role `neondb_owner`, and turn connection pooling **off**. Copy the connection string.

In a new terminal, in the project folder, run this line, paste, and press Enter. Nothing is shown while you paste, and the address does not go into the shell history.

```bash
read -rs PRODUCTION_DIRECT_URL && export PRODUCTION_DIRECT_URL
```

A security warning about `sslmode` may appear in the next steps. It is harmless: our version of the driver already checks the certificate fully.

## 2. Create the tables and the read-only role

```bash
npm run migrate -- --production
```

It must say `PRODUCTION` and `Waiting: 0001_tables, 0002_read_only_role`. If it lists anything else, stop. Type `production` to go ahead. Either both files are applied or neither is. Cancelling still leaves one empty table, `pgmigrations`: the migration library creates its history table before anything else. It is harmless, and the real run uses it.

## 3. Load the companies

```bash
npm run import -- --production
```

Before saving, it shows the plan: 600 added, 0 updated, 0 removed, 90 old names added. If the numbers differ, press Enter to cancel, and nothing is saved. Otherwise type `production`.

## 4. Check

```bash
npm run check -- --production
```

Every row must say `true`, and it must say `app_reader can read every table and change none.`

Keep this terminal open for step 7.

## 5. Give app_reader a real password

Not needed the first time (28 Dec 2026): Neon already gave a working address for `app_reader`. Do this if step 6 shows no password, or if the password may have leaked.

The migration gives it a random password that nobody has seen. In Neon, on branch `production`: **Postgres database > Roles**, then **Reset password** in the menu of `app_reader`. Close the window without copying: the next step copies the whole address.

Do not set this password in Neon's SQL Editor. It keeps a history of every statement.

## 6. Give Vercel the address

1. In Neon, **Connect**: branch `production`, database `neondb`, role **`app_reader`**, connection pooling **on**. Copy the connection string.
2. In Vercel: the project, **Environment Variables**. If a `DATABASE_URL` is already there and you added it by hand, replace it in the next step: it was set before `app_reader` existed, so it cannot be right. If you did not add it, stop: Neon's Vercel integration adds one with the owner role, and may put it back.
3. Set `DATABASE_URL` to the address you copied, for **Production** only, keep it a Secret, and save. No other database variable is needed. The owner address must not be there under any name.
4. **Deployments**, the newest one, **Redeploy**. A new variable only reaches new deployments.

## 7. Confirm the live site

1. Open the site's address followed by `/api/search?q=manthan+logistics`. It must list 7 companies.
2. Within a minute, run step 4 again. `Connected right now` must include `app_reader`. `neondb_owner` there would mean the site has the owner address: remove the variable at once and repeat step 6. Close Neon's SQL Editor first, because it also connects as the owner.
3. Close the terminal. That forgets the owner address.

## Without a person at the keyboard

A script or an AI agent cannot type `production`, so it must pass the exact plan that was approved:

```bash
npm run migrate -- --production --plan "0001_tables, 0002_read_only_role"
npm run import -- --production --plan "600 added, 0 updated, 0 removed, 90 old names added, 0 old names removed"
```

- The command first works out the real plan. Any difference from the approved one stops it with exit code 1, and nothing is applied or saved. There is no option to skip this.
- So the same two commands fail the second time, on purpose: nothing is waiting any more. `--plan ""` means "nothing should be waiting".
- Without `--plan`, production still asks a person.

## If it stops halfway

The migrations are one transaction, and the import is another.

| Stopped | What is left |
|---|---|
| During the migrations | None of our tables and no `app_reader`, only the empty history table |
| Between the two | Empty tables and `app_reader`. Run the import to finish |
| During the import | The same: no companies and no import record |
| Connection lost at the moment of saving | All of that step or none of it. `check` shows which |
| A check fails after the import | The data stays, and the command reports a failure |

## Undoing each step

| Step | How to undo it |
|---|---|
| 1 | Close the terminal |
| 2 and 3, and the role in 5 | Run the SQL below in Neon's SQL Editor, on branch `production`. It deletes our tables, their data and the role. Do step 6 first if the site is already using them |
| 5, if the password may have leaked | Reset it again, then repeat step 6 |
| 6 | Delete the variable in Vercel and redeploy. The page still opens, but searches say they are unavailable |

```sql
begin;
grant app_reader to current_user with inherit true, set true;
drop owned by app_reader;
drop role app_reader;
drop table import_log, word, search_name, old_name, company, pgmigrations;
drop extension fuzzystrmatch;
commit;
```

Neon can also restore the branch to an earlier moment, up to 6 hours back on the Free plan.

## Good to know

- `neondb_owner` has a different password on `development`: it was reset when that branch was made. Nothing in this project uses production's.
- A new branch made from `production`, or resetting `development` from it, copies production's passwords. Reset them on that branch afterwards.
- For a later data file, repeat steps 1, 3 and 4 only.
