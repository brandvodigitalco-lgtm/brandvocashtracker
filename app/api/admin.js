// Admin-only actions: users, categories, opening balance, backup import.
import { q, route, requireRole, cleanText, cleanEntry, cleanEmail, hashPassword, HttpError } from './_lib/core.js';

const ROLES = ['pending', 'staff', 'admin'];
const password = v => { const p = String(v ?? ''); if (p.length < 8 || p.length > 200) throw new HttpError(400, 'Password must be 8 to 200 characters.'); return p; };

export default route(['POST'], async (req, res, b) => {
  const me = await requireRole(req, ['admin']);
  switch (b.action) {
    case 'addUser': {
      if (!ROLES.includes(b.role)) throw new HttpError(400, 'Unknown role.');
      const [u] = await q(`insert into users(email,pass_hash,role) values($1,$2,$3) on conflict(email) do nothing returning id`, [cleanEmail(b.email), await hashPassword(password(b.password)), b.role]);
      if (!u) throw new HttpError(409, 'A user with this email already exists.');
      return { ok: true };
    }
    case 'resetPassword': {
      const rows = await q(`update users set pass_hash=$2 where id::text=$1 returning id`, [String(b.id), await hashPassword(password(b.password))]);
      if (!rows.length) throw new HttpError(404, 'User not found.');
      if (rows[0].id !== me.id) await q(`delete from sessions where user_id=$1`, [rows[0].id]);
      return { ok: true };
    }
    case 'removeUser': {
      if (String(b.id) === me.id) throw new HttpError(400, 'You cannot remove your own account.');
      const rows = await q(`delete from users where id::text=$1 returning id`, [String(b.id)]);
      if (!rows.length) throw new HttpError(404, 'User not found.');
      return { ok: true };
    }
    case 'role': {
      if (!ROLES.includes(b.role)) throw new HttpError(400, 'Unknown role.');
      const rows = await q(`update users set role=$2 where id::text=$1 returning id`, [String(b.id), b.role]);
      if (!rows.length) throw new HttpError(404, 'User not found.');
      return { ok: true };
    }
    case 'addCategory':
      await q(`insert into categories(name) values($1)`, [cleanText(b.name, 60, 'Category')]);
      return { ok: true };
    case 'removeCategory':
      await q(`delete from categories where name=$1`, [String(b.name)]);
      return { ok: true };
    case 'opening': {
      const v = Math.round(Number(b.opening) * 100) / 100;
      if (!Number.isFinite(v) || Math.abs(v) >= 1e12) throw new HttpError(400, 'Opening balance is not valid.');
      await q(`update settings set opening=$1 where id=1`, [v]);
      return { ok: true };
    }
    case 'import': {
      if (!Array.isArray(b.items) || b.items.length > 20000) throw new HttpError(400, 'That file is not a valid backup.');
      const opening = Math.round(Number(b.opening) * 100) / 100;
      if (!Number.isFinite(opening) || Math.abs(opening) >= 1e12) throw new HttpError(400, 'Opening balance is not valid.');
      const items = b.items.map(i => ({ ref: cleanText(i.ref, 100, 'Reference'), ...cleanEntry(i) }));
      // One statement, so the entries and the opening balance change together or not at all.
      const [{ added }] = await q(`with ins as (
          insert into transactions(ref,date,type,amount,category,description,notes)
          select ref,date,type,amount,category,description,notes from jsonb_to_recordset($1::jsonb)
            as x(ref text,date date,type text,amount numeric,category text,description text,notes text)
          on conflict(ref) do nothing returning 1),
        upd as (update settings set opening=$2 where id=1 returning 1)
        select (select count(*) from ins)::int added, (select count(*) from upd)::int u`, [JSON.stringify(items), opening]);
      return { added };
    }
    default: throw new HttpError(400, 'Unknown action.');
  }
});
