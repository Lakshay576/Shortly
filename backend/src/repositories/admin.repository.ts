import { query } from '../config/db';

// ---------------------------------------------------------------------
// Platform-wide stats
// ---------------------------------------------------------------------

export interface PlatformStats {
  totalUsers: number;
  totalLinks: number;
  activeLinks: number;
  totalClicks: number;
  totalUniqueVisitors: number;
  totalReports: number;
  newUsersLast7Days: number;
  newLinksLast7Days: number;
  usersByPlan: { plan: string; count: number }[];
  linksByTrustStatus: { status: string; count: number }[];
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const [
    totalUsers,
    totalLinks,
    activeLinks,
    totalClicks,
    totalUniqueVisitors,
    totalReports,
    newUsersLast7Days,
    newLinksLast7Days,
    usersByPlan,
    linksByTrustStatus,
  ] = await Promise.all([
    query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users`),
    query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM urls`),
    query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM urls WHERE is_active = TRUE`),
    query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM clicks`),
    query<{ count: string }>(
      `SELECT COUNT(DISTINCT ip_hash)::text AS count FROM clicks WHERE ip_hash IS NOT NULL`
    ),
    query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM link_reports`),
    query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM users WHERE created_at >= now() - interval '7 days'`
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM urls WHERE created_at >= now() - interval '7 days'`
    ),
    query<{ plan: string; count: string }>(
      `SELECT plan, COUNT(*)::text AS count FROM users GROUP BY plan ORDER BY plan`
    ),
    query<{ status: string; count: string }>(
      `SELECT trust_status AS status, COUNT(*)::text AS count FROM urls GROUP BY trust_status ORDER BY trust_status`
    ),
  ]);

  return {
    totalUsers: parseInt(totalUsers.rows[0].count, 10),
    totalLinks: parseInt(totalLinks.rows[0].count, 10),
    activeLinks: parseInt(activeLinks.rows[0].count, 10),
    totalClicks: parseInt(totalClicks.rows[0].count, 10),
    totalUniqueVisitors: parseInt(totalUniqueVisitors.rows[0].count, 10),
    totalReports: parseInt(totalReports.rows[0].count, 10),
    newUsersLast7Days: parseInt(newUsersLast7Days.rows[0].count, 10),
    newLinksLast7Days: parseInt(newLinksLast7Days.rows[0].count, 10),
    usersByPlan: usersByPlan.rows.map((r) => ({ plan: r.plan, count: parseInt(r.count, 10) })),
    linksByTrustStatus: linksByTrustStatus.rows.map((r) => ({
      status: r.status,
      count: parseInt(r.count, 10),
    })),
  };
}

/**
 * Platform-wide clicks-by-day, aggregated across ALL links (not scoped
 * to one owner) — reads from the same click_rollups_daily table the
 * per-link analytics endpoint uses, just without the url_id filter.
 */
export async function getPlatformGrowth(days = 30) {
  const [clicksByDay, usersByDay] = await Promise.all([
    query<{ day: string; clicks: string }>(
      `SELECT day::text, SUM(clicks)::text AS clicks FROM click_rollups_daily
       WHERE day >= (CURRENT_DATE - $1::int) GROUP BY day ORDER BY day ASC`,
      [days]
    ),
    query<{ day: string; count: string }>(
      `SELECT created_at::date::text AS day, COUNT(*)::text AS count FROM users
       WHERE created_at >= (CURRENT_DATE - $1::int) GROUP BY day ORDER BY day ASC`,
      [days]
    ),
  ]);
  return {
    clicksByDay: clicksByDay.rows.map((r) => ({ day: r.day, clicks: parseInt(r.clicks, 10) })),
    newUsersByDay: usersByDay.rows.map((r) => ({ day: r.day, count: parseInt(r.count, 10) })),
  };
}

export async function getTopLinks(limit = 10) {
  const { rows } = await query(
    `SELECT u.id, u.short_code, u.long_url, u.domain, u.click_count, u.trust_status, users.email AS owner_email
     FROM urls u
     LEFT JOIN users ON users.id = u.user_id
     ORDER BY u.click_count DESC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

// ---------------------------------------------------------------------
// User management
// ---------------------------------------------------------------------

export interface ListUsersParams {
  search?: string;
  plan?: string;
  limit?: number;
  offset?: number;
}

export async function listUsers({ search, plan, limit = 20, offset = 0 }: ListUsersParams) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (search) {
    conditions.push(`(email ILIKE $${i} OR name ILIKE $${i})`);
    values.push(`%${search}%`);
    i++;
  }
  if (plan) {
    conditions.push(`plan = $${i}`);
    values.push(plan);
    i++;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  values.push(limit, offset);

  const { rows } = await query(
    `SELECT id, email, name, plan, role, is_active, created_at,
            (SELECT COUNT(*) FROM urls WHERE urls.user_id = users.id) AS link_count
     FROM users
     ${where}
     ORDER BY created_at DESC
     LIMIT $${i} OFFSET $${i + 1}`,
    values
  );
  return rows;
}

export async function countUsers({ search, plan }: Pick<ListUsersParams, 'search' | 'plan'>) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (search) {
    conditions.push(`(email ILIKE $${i} OR name ILIKE $${i})`);
    values.push(`%${search}%`);
    i++;
  }
  if (plan) {
    conditions.push(`plan = $${i}`);
    values.push(plan);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users ${where}`, values);
  return parseInt(rows[0].count, 10);
}

export interface AdminUserUpdate {
  plan?: string;
  role?: string;
  isActive?: boolean;
}

export async function adminUpdateUser(id: string, updates: AdminUserUpdate) {
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (updates.plan !== undefined) {
    setClauses.push(`plan = $${i++}`);
    values.push(updates.plan);
  }
  if (updates.role !== undefined) {
    setClauses.push(`role = $${i++}`);
    values.push(updates.role);
  }
  if (updates.isActive !== undefined) {
    setClauses.push(`is_active = $${i++}`);
    values.push(updates.isActive);
  }

  if (setClauses.length === 0) return null;

  values.push(id);
  const { rows } = await query(
    `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${i} RETURNING id, email, name, plan, role, is_active`,
    values
  );
  return rows[0] || null;
}

// ---------------------------------------------------------------------
// Link moderation (across ALL users, not ownership-scoped)
// ---------------------------------------------------------------------

export interface ListLinksParams {
  search?: string;
  trustStatus?: string;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

export async function listAllLinks({ search, trustStatus, isActive, limit = 20, offset = 0 }: ListLinksParams) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (search) {
    conditions.push(`(u.short_code ILIKE $${i} OR u.long_url ILIKE $${i})`);
    values.push(`%${search}%`);
    i++;
  }
  if (trustStatus) {
    conditions.push(`u.trust_status = $${i++}`);
    values.push(trustStatus);
  }
  if (isActive !== undefined) {
    conditions.push(`u.is_active = $${i++}`);
    values.push(isActive);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  values.push(limit, offset);

  const { rows } = await query(
    `SELECT u.*, users.email AS owner_email,
            (SELECT COUNT(*) FROM link_reports WHERE link_reports.url_id = u.id) AS report_count
     FROM urls u
     LEFT JOIN users ON users.id = u.user_id
     ${where}
     ORDER BY u.created_at DESC
     LIMIT $${i} OFFSET $${i + 1}`,
    values
  );
  return rows;
}

export async function countAllLinks({ search, trustStatus, isActive }: Omit<ListLinksParams, 'limit' | 'offset'>) {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let i = 1;

  if (search) {
    conditions.push(`(short_code ILIKE $${i} OR long_url ILIKE $${i})`);
    values.push(`%${search}%`);
    i++;
  }
  if (trustStatus) {
    conditions.push(`trust_status = $${i++}`);
    values.push(trustStatus);
  }
  if (isActive !== undefined) {
    conditions.push(`is_active = $${i++}`);
    values.push(isActive);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM urls ${where}`, values);
  return parseInt(rows[0].count, 10);
}

export async function adminDeleteLink(id: string): Promise<boolean> {
  const { rowCount } = await query(`DELETE FROM urls WHERE id = $1`, [id]);
  return (rowCount ?? 0) > 0;
}

export async function adminSetLinkActive(id: string, isActive: boolean) {
  const { rows } = await query(`UPDATE urls SET is_active = $2 WHERE id = $1 RETURNING *`, [id, isActive]);
  return rows[0] || null;
}

export async function adminSetLinkTrustStatus(id: string, status: string) {
  const { rows } = await query(`UPDATE urls SET trust_status = $2 WHERE id = $1 RETURNING *`, [id, status]);
  return rows[0] || null;
}

// ---------------------------------------------------------------------
// Reported links (community moderation queue)
// ---------------------------------------------------------------------

export async function listReportedLinks(limit = 20, offset = 0) {
  const { rows } = await query(
    `SELECT u.id, u.short_code, u.long_url, u.domain, u.trust_status, u.is_active, users.email AS owner_email,
            COUNT(lr.id) AS report_count,
            array_agg(DISTINCT lr.reason) AS reasons,
            MAX(lr.created_at) AS last_reported_at
     FROM urls u
     JOIN link_reports lr ON lr.url_id = u.id
     LEFT JOIN users ON users.id = u.user_id
     GROUP BY u.id, users.email
     ORDER BY COUNT(lr.id) DESC, MAX(lr.created_at) DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return rows;
}