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
4. **Create the admin account straight away.** Open the site. While no account exists, it shows
   "Create the admin account". Enter your email and a strong password. That account is the admin, and
   from then on the page only offers "Sign in". Do this right after step 3, before sharing the link.
5. **Add your team.** Admin tab → Users → enter their email, a temporary password and a role → Add user.
   Tell them the password yourself. Nobody can create their own account.

Roles: pending sees nothing (use it to block someone). Staff see all entries, add entries, and edit or delete their own.
Admin can do everything, plus manage users, categories, opening balance and backups.

Notes
- There is no public sign-up and no email. If someone forgets their password, an admin uses
  "Reset password" in the Admin tab. Removing a user keeps their entries. The last admin can't be
  removed or demoted.
- Ten wrong passwords for one email lock that email for 15 minutes.
- Never put `DATABASE_URL` in code or in GitHub. It lives only in Vercel's environment variables.

Tests (throwaway local Postgres only, never the real database):
`cd tests && npm install && TEST_DATABASE_URL=postgresql://postgres@localhost:5432/postgres node --test`
