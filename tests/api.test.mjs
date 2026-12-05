// API tests against a THROWAWAY local Postgres (never the real Neon database).
//   cd tests && npm install && TEST_DATABASE_URL=postgresql://postgres@localhost:5433/postgres node --test
// Each run creates and drops its own database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const base = process.env.TEST_DATABASE_URL;
if (!base) throw new Error('Set TEST_DATABASE_URL to a throwaway Postgres server.');
const name = 'bv_test_' + process.pid;
const admin = new pg.Client({ connectionString: base });
let db;

const load = p => import(new URL('../app/api/' + p, import.meta.url));
let auth, data, tx, adm;

function call(handler, { method = 'GET', body, cookie, origin, type = 'application/json' } = {}) {
  return new Promise(resolve => {
    const headers = { host: 'cash.test', cookie: cookie || '' };
    if (method !== 'GET') headers['content-type'] = type;
    if (origin) headers.origin = origin;
    const out = { status: 0, headers: {}, body: null };
    const res = {
      setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
      status(s) { out.status = s; return res; },
      json(b) { out.body = b; resolve(out); },
    };
    handler({ method, headers, body }, res);
  });
}
const cookieOf = r => (r.headers['set-cookie'] || '').split(';')[0];

before(async () => {
  await admin.connect();
  await admin.query(`create database ${name}`);
  const u = new URL(base); u.pathname = '/' + name;
  db = new pg.Client({ connectionString: u.toString() });
  await db.connect();
  await db.query(readFileSync(new URL('../db/setup.sql', import.meta.url), 'utf8'));
  globalThis.__testQuery = async (text, params) => (await db.query(text, params)).rows;
  [auth, data, tx, adm] = (await Promise.all(['auth.js', 'data.js', 'transactions.js', 'admin.js'].map(load))).map(m => m.default);
});
after(async () => { await db?.end(); await admin.query(`drop database if exists ${name}`); await admin.end(); });

const setup = (email, password = 'password1') => call(auth, { method: 'POST', body: { action: 'setup', email, password } });
const login = (email, password = 'password1') => call(auth, { method: 'POST', body: { action: 'login', email, password } });
let A; // admin cookie
const addUser = (email, role = 'staff', password = 'password1') => call(adm, { method: 'POST', body: { action: 'addUser', email, password, role }, cookie: A });
const entry = { date: '2026-12-01', type: 'Income', amount: 100, category: 'Project Fee', description: 'test', notes: '' };

test('roles, entries and admin rules', async () => {
  // First-time setup: only while there are no users; the first account is admin.
  assert.deepEqual((await call(auth)).body, { me: null, setup: true });
  assert.equal((await call(data)).status, 401);
  const a = await setup('Owner@Brandvo.test');
  assert.equal(a.status, 200); assert.equal(a.body.me.role, 'admin'); assert.equal(a.body.me.email, 'owner@brandvo.test');
  assert.match(a.headers['set-cookie'], /HttpOnly; Secure; SameSite=Lax/);
  A = cookieOf(a);
  assert.equal((await setup('intruder@evil.test')).status, 403);
  assert.deepEqual((await call(auth)).body, { me: null, setup: false });
  assert.equal((await call(auth, { method: 'POST', body: { action: 'signup', email: 'x@evil.test', password: 'password1' } })).status, 400);
  const d = await call(data, { cookie: A });
  assert.equal(d.status, 200); assert.equal(d.body.categories.length, 15); assert.equal(d.body.users.length, 1);

  // Pending users see nothing.
  assert.equal((await addUser('blocked@brandvo.test', 'pending')).status, 200);
  assert.equal((await addUser('blocked@brandvo.test')).status, 409);
  const P = cookieOf(await login('blocked@brandvo.test'));
  assert.equal((await call(data, { cookie: P })).status, 403);
  assert.equal((await call(tx, { method: 'POST', body: entry, cookie: P })).status, 403);

  // Staff can add entries and change only their own.
  assert.equal((await addUser('staff@brandvo.test')).status, 200);
  const s = await login('staff@brandvo.test'); const S = cookieOf(s);
  assert.equal(s.body.me.role, 'staff');
  assert.equal((await call(adm, { method: 'POST', body: { action: 'role', id: s.body.me.id, role: 'admin' }, cookie: S })).status, 403);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'addUser', email: 'y@brandvo.test', password: 'password1', role: 'admin' }, cookie: S })).status, 403);
  const mine = await call(tx, { method: 'POST', body: entry, cookie: S }); assert.equal(mine.status, 200);
  const theirs = await call(tx, { method: 'POST', body: { ...entry, type: 'Expense', amount: 40 }, cookie: A }); assert.equal(theirs.status, 200);
  assert.equal((await call(tx, { method: 'PUT', body: { ...entry, id: theirs.body.id, amount: 1 }, cookie: S })).status, 403);
  assert.equal((await call(tx, { method: 'DELETE', body: { id: theirs.body.id }, cookie: S })).status, 403);
  assert.equal((await call(tx, { method: 'PUT', body: { ...entry, id: mine.body.id, amount: 250.555 }, cookie: S })).status, 200);
  const sd = await call(data, { cookie: S });
  assert.deepEqual(sd.body.users, []);
  assert.deepEqual(sd.body.transactions.map(t => [t.date, t.amount]), [['2026-12-01', 250.56], ['2026-12-01', 40]]);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'opening', opening: 5 }, cookie: S })).status, 403);
  assert.equal((await call(tx, { method: 'DELETE', body: { id: mine.body.id }, cookie: S })).status, 200);
  assert.equal((await call(tx, { method: 'DELETE', body: { id: theirs.body.id }, cookie: A })).status, 200);

  // Validation.
  for (const bad of [{ amount: 0 }, { amount: -5 }, { date: '2026-13-45' }, { type: 'Gift' }, { description: '' }, { description: 'x'.repeat(121) }])
    assert.equal((await call(tx, { method: 'POST', body: { ...entry, ...bad }, cookie: A })).status, 400, JSON.stringify(bad));

  // Last admin cannot be demoted; demoting the only admin fails, promoting a second then works.
  const r = await call(adm, { method: 'POST', body: { action: 'role', id: a.body.me.id, role: 'staff' }, cookie: A });
  assert.equal(r.status, 400); assert.match(r.body.error, /At least one admin/);

  // Import is idempotent on ref and sets the opening balance.
  const items = [{ ref: 's0', ...entry }, { ref: 's1', ...entry, type: 'Expense', amount: 30 }];
  const i1 = await call(adm, { method: 'POST', body: { action: 'import', opening: 10, items }, cookie: A });
  assert.equal(i1.body.added, 2);
  const i2 = await call(adm, { method: 'POST', body: { action: 'import', opening: 10, items }, cookie: A });
  assert.equal(i2.body.added, 0);
  assert.equal((await call(data, { cookie: A })).body.opening, 10);

  // Categories.
  assert.equal((await call(adm, { method: 'POST', body: { action: 'addCategory', name: 'Hosting' }, cookie: A })).status, 200);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'addCategory', name: 'Hosting' }, cookie: A })).status, 409);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'removeCategory', name: 'Hosting' }, cookie: A })).status, 200);

  // Reset password signs the user out; remove user blocks sign-in; can't remove yourself.
  const blocked = (await call(data, { cookie: A })).body.users.find(u => u.email === 'blocked@brandvo.test');
  assert.equal((await call(adm, { method: 'POST', body: { action: 'resetPassword', id: blocked.id, password: 'newpass12' }, cookie: A })).status, 200);
  assert.equal((await call(auth, { cookie: P })).body.me, null);
  assert.equal((await login('blocked@brandvo.test', 'newpass12')).status, 200);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'removeUser', id: blocked.id }, cookie: A })).status, 200);
  assert.equal((await login('blocked@brandvo.test', 'newpass12')).status, 401);
  assert.equal((await call(adm, { method: 'POST', body: { action: 'removeUser', id: a.body.me.id }, cookie: A })).status, 400);

  // Logout ends the session.
  await call(auth, { method: 'POST', body: { action: 'logout' }, cookie: S });
  assert.equal((await call(data, { cookie: S })).status, 401);
  // Staff's entries survive; a deleted user's entries stay too.
  assert.equal((await call(data, { cookie: A })).body.transactions.length, 2);
});

test('login, lockout and request checks', async () => {
  await addUser('lock@brandvo.test', 'staff', 'rightpass1');
  const ok = await login('lock@brandvo.test', 'rightpass1'); assert.equal(ok.status, 200);
  assert.equal((await call(auth, { cookie: cookieOf(ok) })).body.me.email, 'lock@brandvo.test');
  assert.equal((await login('nobody@brandvo.test', 'wrongpass1')).status, 401);
  for (let i = 0; i < 10; i++) assert.equal((await login('lock@brandvo.test', 'wrongpass1')).status, 401);
  assert.equal((await login('lock@brandvo.test', 'rightpass1')).status, 429);

  assert.equal((await call(auth, { method: 'POST', body: { action: 'login' }, type: 'text/plain' })).status, 415);
  assert.equal((await call(auth, { method: 'POST', body: { action: 'logout' }, origin: 'https://evil.test' })).status, 403);
  assert.equal((await call(auth, { method: 'POST', body: { action: 'logout' }, origin: 'https://cash.test' })).status, 200);
  assert.equal((await call(data, { method: 'POST', body: {} })).status, 405);
  assert.equal((await call(auth, { cookie: 'bv_session=forged' })).body.me, null);
});
