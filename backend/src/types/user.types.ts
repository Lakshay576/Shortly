export type UserRole = 'user' | 'super_admin';

export interface User {
  id: string;
  email: string;
  name: string | null;
  plan: 'free' | 'pro' | 'enterprise';
  role: UserRole;
  is_active: boolean;
  created_at: Date;
}

export interface UserRow extends User {
  password_hash: string;
  updated_at: Date;
}

export interface AuthTokenPayload {
  userId: string;
  email: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: Pick<User, 'id' | 'email' | 'name' | 'plan' | 'role'>;
}