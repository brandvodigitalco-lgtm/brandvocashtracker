# Brandvo Cash Manager: project brief

## Goal
Replace the "Brandvo Cash In Hand Tracker" Google Sheet with a web app on Vercel, where the
Brandvo team can add income and expenses, see cash in hand, and manage it from an admin panel.

## Requirements from the owner (Abhishek)
- Same fields and categories as the sheet; amounts in INR (₹).
- Same theme as https://brandvodigital.com/
- Keep all existing information and entries.
- Admin panel with real login and team access (chosen over a browser-only panel).
- Deploy to Vercel using the Brandvo browser/account.

## Current state (5 Dec 2026)
- `app/`: current version. Static HTML/CSS/JS + Supabase (auth, Postgres, row-level security). No build step.
- `app-local/`: earlier browser-only version (localStorage). Superseded; kept for reference.
- NOT deployed. No Supabase project is configured; `app/config.js` holds placeholders.
- Tested only against a local Postgres with a mocked Supabase auth schema, and a mocked
  supabase-js client in Playwright. Never run against a real Supabase project.
- The Google Sheet's $ formatting was changed to ₹ (display only, no conversion).

## Layout
- `app/`            deploy this folder only
- `db/setup.sql`    schema, roles, policies, default categories (run once)
- `private/`        real financial data: never deploy or commit
- `tests/`          `ui_test.py` (Playwright), `run_db_test.sh` (throwaway Postgres only)
- `SETUP.md`        go-live steps

## Roles
pending: sees nothing. staff: reads all, adds, edits/deletes own. admin: everything, plus
users, categories, opening balance, import/export. The last admin cannot be demoted.

## Reference figures (20 entries, 7 Sep to 2 Dec 2026)
Income ₹24,400. Expenses ₹17,360. Cash in hand ₹7,040. Opening balance 0.

## Theme
Background #06050b. Gradient 100deg: #3a2bff, #a21fd6 45%, #ec1fbd 70%, #ff8a1f.
Space Grotesk headings, Inter body, pill buttons. Logo is loaded from brandvodigital.com.

## Open items
1. Create the Supabase project, run the SQL, fill `app/config.js` (anon/publishable key only,
   never the service_role or secret key).
2. Deploy `app/` to Vercel. The Chrome login seen so far (note3tws-alt) offered only a
   "MoonPadel" team; the owner rejected it. Confirm the Brandvo account before deploying.
   An upload of the old version was left undeployed on Vercel's New Project screen.
3. Set the Supabase Auth Site URL, create the first admin, test with real accounts.
4. Possibly: Indian digit grouping already applies in the app (en-IN); the sheet still uses 100,000 style.
5. Data to review with the owner: the ₹10,000 "kitchen gallary" income is under
   Freelancer/Contractor, and the ₹1,970 hosting expense is under Project Fee. Do not change unasked.
