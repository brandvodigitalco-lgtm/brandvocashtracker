// GET everything the signed-in staff member or admin can see.
import { q, route, requireRole } from './_lib/core.js';

export default route(['GET'], async req => {
  const me = await requireRole(req, ['staff', 'admin']);
  const [transactions, categories, [settings], users] = await Promise.all([
    q(`select id,ref,created_by,date::text date,type,amount::float8 amount,category,description,notes from transactions order by date,created_at,id`),
    q(`select name from categories order by position,name`),
    q(`select opening::float8 opening from settings where id=1`),
    me.role === 'admin' ? q(`select id,email,role from users order by email`) : [],
  ]);
  return { me, opening: settings ? settings.opening : 0, categories, transactions, users };
});
