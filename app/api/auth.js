// GET: who is signed in, and whether first-time setup is still open.
// POST {action: setup|login|logout, email, password}. There is no public sign-up: admins add users.
import { q, route, HttpError, hashPassword, checkPassword, startSession, endSession, currentUser, cleanEmail } from './_lib/core.js';

const MAX_FAILS = 10, WINDOW = '15 minutes';

export default route(['GET', 'POST'], async (req, res, b) => {
  if (req.method === 'GET') {
    const me = await currentUser(req);
    if (me) return { me, setup: false };
    const [{ n }] = await q(`select count(*)::int n from users`);
    return { me: null, setup: n === 0 };
  }
  if (b.action === 'logout') { await endSession(req, res); return { ok: true }; }
  const email = cleanEmail(b.email), password = String(b.password ?? '');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be 8 to 200 characters.');

  if (b.action === 'setup') {
    // Only works while there are no users at all: the very first account becomes the admin.
    const [u] = await q(`insert into users(email,pass_hash,role) select $1,$2,'admin' where not exists(select 1 from users) returning id,email,role`, [email, await hashPassword(password)]);
    if (!u) throw new HttpError(403, 'Setup is already done. Sign in, or ask your admin for an account.');
    await startSession(res, u.id);
    return { me: u };
  }
  if (b.action === 'login') {
    const [{ n }] = await q(`select count(*)::int n from login_failures where email=$1 and at>now()-interval '${WINDOW}'`, [email]);
    if (n >= MAX_FAILS) throw new HttpError(429, 'Too many failed sign-ins. Wait 15 minutes and try again.');
    const [u] = await q(`select id,email,role,pass_hash from users where email=$1`, [email]);
    // Hash anyway when the user is unknown, so response time doesn't reveal which emails exist.
    const ok = u ? await checkPassword(password, u.pass_hash) : (await hashPassword(password), false);
    if (!ok) {
      await q(`insert into login_failures(email) values($1)`, [email]);
      await q(`delete from login_failures where at<now()-interval '1 day'`);
      throw new HttpError(401, 'Wrong email or password.');
    }
    await q(`delete from login_failures where email=$1`, [email]);
    await startSession(res, u.id);
    return { me: { id: u.id, email: u.email, role: u.role } };
  }
  throw new HttpError(400, 'Unknown action.');
});
