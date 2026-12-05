# Brandvo Cash Manager: setup

1. Create a free project at supabase.com.
2. SQL Editor: paste and run `db/setup.sql`, then `private/existing-entries.sql`.
3. Project Settings > API: copy the Project URL and the anon (publishable) key into `config.js`
   inside the `app/` folder. Never use the service_role or secret key.
4. Deploy the `app/` folder only at vercel.com/drop.
5. Supabase > Authentication > URL Configuration: set Site URL to your Vercel link.
6. Open the link, click "Create account", and confirm the email.
7. Make yourself admin. In the SQL Editor run (with your email):
   update public.profiles set role='admin' where email='you@example.com';
8. Refresh the app. Staff create their own accounts; you approve them in the Admin tab.

Roles: pending sees nothing. Staff see all entries, add entries, and edit or delete their own.
Admin can do everything, plus manage users, categories, opening balance and backups.
