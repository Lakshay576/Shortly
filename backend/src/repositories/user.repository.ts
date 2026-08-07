import { query } from '../config/db';
import { User, UserRow } from '../types/user.types';

export async function createUser({
  email,
  passwordHash,
  name,
}: {
  email: string;
  passwordHash: string;
  name?: string | null;
}): Promise<User> {
  const { rows } = await query<User>(
    `INSERT INTO users (email, password_hash, name)
     VALUES ($1, $2, $3)
     RETURNING id, email, name, plan, role, is_active, created_at`,
    [email, passwordHash, name]
  );
  return rows[0];
}

export async function findByEmail(email: string): Promise<UserRow | null> {
  const { rows } = await query<UserRow>(`SELECT * FROM users WHERE email = $1`, [email]);
  return rows[0] || null;
}

export async function findById(id: string): Promise<User | null> {
  const { rows } = await query<User>(
    `SELECT id, email, name, plan, role, is_active, created_at FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}

export async function createSession({
  userId,
  refreshToken,
  userAgent,
  ipAddress,
  expiresAt,
}: {
  userId: string;
  refreshToken: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
}): Promise<{ id: string }> {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO sessions (user_id, refresh_token, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [userId, refreshToken, userAgent, ipAddress, expiresAt]
  );
  return rows[0];
}

export async function findSessionByToken(refreshToken: string) {
  const { rows } = await query(
    `SELECT * FROM sessions WHERE refresh_token = $1 AND revoked = FALSE AND expires_at > now()`,
    [refreshToken]
  );
  return rows[0] || null;
}

export async function revokeSession(refreshToken: string): Promise<void> {
  await query(`UPDATE sessions SET revoked = TRUE WHERE refresh_token = $1`, [refreshToken]);
}

export async function revokeAllSessionsForUser(userId: string): Promise<void> {
  await query(`UPDATE sessions SET revoked = TRUE WHERE user_id = $1`, [userId]);
}