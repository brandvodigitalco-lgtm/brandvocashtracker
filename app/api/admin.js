// Admin-only actions: user roles, categories, opening balance, backup import.
import { q, route, requireRole, cleanText, cleanEntry, HttpError } from './_lib/core.js';

export default route(['POST'], async (req, res, b) => {
  await requireRole(req, ['admin']);
  switch (b.action) {
    case 'role': {
      if (!['pending', 'staff', 'admin'].includes(b.role)) throw new HttpError(400, 'Unknown role.');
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
