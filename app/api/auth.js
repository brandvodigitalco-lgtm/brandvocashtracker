// GET: who is signed in. POST {action: signup|login|logout, email, password}.
import { q, route, HttpError, hashPassword, checkPassword, startSession, endSession, currentUser, cleanEmail } from './_lib/core.js';

const MAX_FAILS = 10, WINDOW = '15 minutes';

export default route(['GET', 'POST'], async (req, res, b) => {
  if (req.method === 'GET') {
    const me = await currentUser(req);
    if (!me) throw new HttpError(401, 'Please sign in.');
    return { me };
  }
  if (b.action === 'logout') { await endSession(req, res); return { ok: true }; }
  const email = cleanEmail(b.email), password = String(b.password ?? '');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'Password must be 8 to 200 characters.');

  if (b.action === 'signup') {
    const [u] = await q(`insert into users(email,pass_hash) values($1,$2) on conflict(email) do nothing returning id,email,role`, [email, await hashPassword(password)]);
    if (!u) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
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
