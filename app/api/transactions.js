// POST: add. PUT {id,...}: edit. DELETE {id}. Staff may edit or delete only their own entries.
import { q, route, requireRole, cleanEntry, HttpError } from './_lib/core.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default route(['POST', 'PUT', 'DELETE'], async (req, res, b) => {
  const me = await requireRole(req, ['staff', 'admin']);
  if (req.method === 'POST') {
    const e = cleanEntry(b);
    const [row] = await q(`insert into transactions(date,type,amount,category,description,notes,created_by) values($1,$2,$3,$4,$5,$6,$7) returning id`,
      [e.date, e.type, e.amount, e.category, e.description, e.notes, me.id]);
    return row;
  }
  if (!UUID.test(String(b.id))) throw new HttpError(400, 'Missing entry id.');
  const admin = me.role === 'admin';
  const own = admin ? 'true' : 'created_by=$2';
  const params = admin ? [b.id] : [b.id, me.id];
  let rows;
  if (req.method === 'PUT') {
    const e = cleanEntry(b), n = params.length;
    rows = await q(`update transactions set date=$${n + 1},type=$${n + 2},amount=$${n + 3},category=$${n + 4},description=$${n + 5},notes=$${n + 6} where id=$1 and ${own} returning id`,
      [...params, e.date, e.type, e.amount, e.category, e.description, e.notes]);
  } else {
    rows = await q(`delete from transactions where id=$1 and ${own} returning id`, params);
  }
  if (!rows.length) throw new HttpError(403, 'Nothing changed. The entry is gone, or staff can only change their own entries.');
  return rows[0];
});
