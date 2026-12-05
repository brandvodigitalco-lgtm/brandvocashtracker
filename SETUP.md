# Brandvo Cash Manager: setup (Vercel + Neon Postgres)

Everything runs inside the Brandvo Vercel account. No other service is needed.

1. **Import the project.** Sign in to vercel.com with the Brandvo account. Click Add New → Project and
   import the `brandvocashtracker` GitHub repo. Set **Root Directory** to `app`. Leave the Framework
   Preset on "Other". Click Deploy. The first deploy shows "Database is not connected" until step 2.
2. **Add the database.** In the project, open Storage → Create Database → Neon (Postgres). Pick the
   region closest to India (for example Singapore) and connect it to the project for all environments.
   This adds `DATABASE_URL` for you. Then Deployments → ⋯ → Redeploy.
   Optional: under Settings → Functions, set the function region to match the database region.
3. **Create the tables.** Storage → your database → Open in Neon → SQL Editor. Paste and run
   `db/setup.sql`. Then paste and run `private/existing-entries.sql` from your own copy of the project
   (it is not on GitHub). It is safe to run twice. Check: `select count(*) from transactions;` returns 20.
4. **Create your account.** Open the site and click "Create account". It starts as pending.
5. **Make yourself admin.** In the Neon SQL Editor, run (with your email, in lower case):
   `update users set role='admin' where email='you@example.com';`
6. Refresh the site. Staff create their own accounts; you approve them in the Admin tab.

Roles: pending sees nothing. Staff see all entries, add entries, and edit or delete their own.
Admin can do everything, plus manage users, categories, opening balance and backups.

Notes
- There is no email confirmation or password reset by email. If someone forgets their password,
  delete their row in the Neon SQL Editor (`delete from users where email='...';`) and they sign up again;
  their entries stay. The last admin can't be deleted or demoted.
- Ten wrong passwords for one email lock that email for 15 minutes.
- Never put `DATABASE_URL` in code or in GitHub. It lives only in Vercel's environment variables.

Tests (throwaway local Postgres only, never the real database):
`cd tests && npm install && TEST_DATABASE_URL=postgresql://postgres@localhost:5432/postgres node --test`
