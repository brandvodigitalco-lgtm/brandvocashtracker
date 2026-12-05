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
- `app/`: current version. Static HTML/CSS/JS in `app/public/`, Vercel functions in `app/api/`
  (email+password login, no public sign-up: first visitor creates the admin while the users
  table is empty, then admins add users; HttpOnly session cookie; roles enforced in the API), Neon Postgres via
  `DATABASE_URL`. No build step. Supabase was dropped at the owner's request.
- `app-local/`: earlier browser-only version (localStorage). Superseded; kept for reference.
- NOT deployed. No Neon database yet.
- Tested against a throwaway local Postgres (`tests/api.test.mjs`) and a local browser smoke test.
  Never run against the real Neon database.
- The Google Sheet's $ formatting was changed to ₹ (display only, no conversion).

## Layout
- `app/`            deploy this folder only (Vercel Root Directory = `app`)
- `app/public/`     static site; `app/api/` serverless endpoints; `app/api/_lib/` shared code
- `db/setup.sql`    schema, last-admin trigger, default categories (run once in Neon)
- `private/`        real financial data: never deploy or commit
- `tests/`          `api.test.mjs` (node --test, throwaway Postgres only)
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
1. Add a Neon database from the Vercel project's Storage tab, run the SQL (see SETUP.md).
2. Deploy `app/` to Vercel. The Chrome login seen so far (note3tws-alt) offered only a
   "MoonPadel" team; the owner rejected it. Confirm the Brandvo account before deploying.
   An upload of the old version was left undeployed on Vercel's New Project screen.
3. Create the first admin on the site right after the database is set up, test with real accounts.
4. Possibly: Indian digit grouping already applies in the app (en-IN); the sheet still uses 100,000 style.
5. Data to review with the owner: the ₹10,000 "kitchen gallary" income is under
   Freelancer/Contractor, and the ₹1,970 hosting expense is under Project Fee. Do not change unasked.
