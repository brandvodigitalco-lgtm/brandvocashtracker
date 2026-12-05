// Shared server code. Files under api/_lib are not exposed as endpoints.
import { neon } from '@neondatabase/serverless';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
let sql;

// Runs one SQL statement and returns its rows. Tests swap in a local Postgres via globalThis.__testQuery.
export async function q(text, params = []) {
  if (globalThis.__testQuery) return globalThis.__testQuery(text, params);
  if (!process.env.DATABASE_URL) throw new HttpError(500, 'Database is not connected. Add a Neon database to this Vercel project.');
  sql ??= neon(process.env.DATABASE_URL);
  return sql.query(text, params);
}

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

const COOKIE = 'bv_session', DAYS = 30;

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
export async function checkPassword(pw, stored) {
  const [kind, salt, hex] = String(stored).split('$');
  if (kind !== 'scrypt' || !salt || !hex) return false;
  const key = await scrypt(pw, Buffer.from(salt, 'hex'), 64);
  const want = Buffer.from(hex, 'hex');
  return want.length === key.length && timingSafeEqual(want, key);
}
const tokenHash = t => createHash('sha256').update(t).digest('hex');

function readCookie(req) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return null;
}
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export async function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  await q(`insert into sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '${DAYS} days')`, [tokenHash(token), userId]);
  await q(`delete from sessions where user_id=$1 and expires_at<now()`, [userId]);
  res.setHeader('Set-Cookie', cookie(token, DAYS * 86400));
}
export async function endSession(req, res) {
  const t = readCookie(req);
  if (t) await q(`delete from sessions where token_hash=$1`, [tokenHash(t)]);
  res.setHeader('Set-Cookie', cookie('', 0));
}
export async function currentUser(req) {
  const t = readCookie(req);
  if (!t) return null;
  const [u] = await q(`select u.id,u.email,u.role from sessions s join users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now()`, [tokenHash(t)]);
  return u || null;
}
export async function requireRole(req, roles) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, 'Please sign in.');
  if (!roles.includes(u.role)) throw new HttpError(403, u.role === 'pending' ? 'Your account is waiting for an admin to approve it.' : 'You do not have permission to do that.');
  return u;
}

// Wraps a handler: method check, basic CSRF protection, JSON errors, no caching.
export function route(methods, fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (!methods.includes(req.method)) { res.setHeader('Allow', methods.join(', ')); throw new HttpError(405, 'Method not allowed.'); }
      if (req.method !== 'GET') {
        if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'Expected JSON.');
        const origin = req.headers.origin, host = req.headers['x-forwarded-host'] || req.headers.host;
        if (origin && new URL(origin).host !== host) throw new HttpError(403, 'Cross-site request blocked.');
      }
      const body = typeof req.body === 'object' && req.body ? req.body : {};
      const out = await fn(req, res, body);
      res.status(200).json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.message });
      if (e && e.code === 'P0001') return res.status(400).json({ error: e.message });
      if (e && e.code === '23505') return res.status(409).json({ error: 'That already exists.' });
      console.error(e);
      res.status(500).json({ error: 'Something went wrong. Please try again.' });
    }
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v, max, name, required = true) => {
  const s = String(v ?? '').trim();
  if (required && !s) throw new HttpError(400, `${name} is required.`);
  if (s.length > max) throw new HttpError(400, `${name} is too long (max ${max}).`);
  return s;
};
export function cleanEntry(b) {
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!DATE.test(String(b.date)) || isNaN(Date.parse(b.date))) throw new HttpError(400, 'Date is not valid.');
  if (!['Income', 'Expense'].includes(b.type)) throw new HttpError(400, 'Type must be Income or Expense.');
  if (!(amount > 0 && amount < 1e12)) throw new HttpError(400, 'Amount must be more than 0.');
  return { date: b.date, type: b.type, amount, category: text(b.category, 60, 'Category'), description: text(b.description, 120, 'Description'), notes: text(b.notes, 200, 'Notes', false) };
}
export const cleanEmail = v => { const e = String(v ?? '').trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) throw new HttpError(400, 'Enter a valid email.'); return e; };
export const cleanText = text;
