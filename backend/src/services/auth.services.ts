import bcrypt from 'bcryptjs';
import * as userRepo from '../repositories/user.repository';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { ApiError } from '../utils/ApiError';
import { AuthResult, User } from '../types/user.types';

const SALT_ROUNDS = 12;

export async function register({
  email,
  password,
  name,
}: {
  email: string;
  password: string;
  name?: string;
}): Promise<User> {
  const existing = await userRepo.findByEmail(email);
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  return userRepo.createUser({ email, passwordHash, name });
}

export async function login({
  email,
  password,
  userAgent,
  ipAddress,
}: {
  email: string;
  password: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<AuthResult> {
  const user = await userRepo.findByEmail(email);
  if (!user || !user.is_active) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const matches = await bcrypt.compare(password, user.password_hash);
  if (!matches) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  return issueTokens({ user, userAgent, ipAddress });
}

export async function issueTokens({
  user,
  userAgent,
  ipAddress,
}: {
  user: User;
  userAgent?: string;
  ipAddress?: string;
}): Promise<AuthResult> {
  const payload = { userId: user.id, email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  // 7 days from now, matching JWT_REFRESH_EXPIRES_IN default — stored so we
  // can revoke sessions server-side (a stateless JWT alone can't be revoked).
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await userRepo.createSession({ userId: user.id, refreshToken, userAgent, ipAddress, expiresAt });

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name, plan: user.plan, role: user.role },
  };
}

export async function refresh({ refreshToken }: { refreshToken: string }): Promise<{ accessToken: string }> {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  // Check the session table, not just the JWT signature — this is what
  // lets us revoke a specific refresh token (logout) even though JWTs
  // are otherwise stateless.
  const session = await userRepo.findSessionByToken(refreshToken);
  if (!session) {
    throw ApiError.unauthorized('Session has been revoked or expired');
  }

  const user = await userRepo.findById(payload.userId);
  if (!user) {
    throw ApiError.unauthorized('User no longer exists');
  }

  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  return { accessToken };
}

export async function logout({ refreshToken }: { refreshToken: string }): Promise<void> {
  await userRepo.revokeSession(refreshToken);
}