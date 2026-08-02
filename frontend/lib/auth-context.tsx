'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api } from './api';
import { User } from '@/types/api.types';

interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Rehydrate from localStorage on load — the access token itself isn't
    // re-validated here (that happens naturally on the first authenticated
    // API call); this just restores the UI's "logged in" state.
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('accessToken');
    if (storedUser && token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time rehydration from localStorage on mount
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);

    // api.ts dispatches this when a 401 survives a refresh attempt (i.e.
    // the refresh token itself is invalid/expired) — without this listener,
    // the API client would correctly clear localStorage but the React
    // state (and therefore the UI) would still think the user is logged in.
    function handleForcedLogout() {
      setUser(null);
    }
    window.addEventListener('auth:logout', handleForcedLogout);
    return () => window.removeEventListener('auth:logout', handleForcedLogout);
  }, []);

  function persistSession(result: AuthResult) {
    localStorage.setItem('accessToken', result.accessToken);
    localStorage.setItem('refreshToken', result.refreshToken);
    localStorage.setItem('user', JSON.stringify(result.user));
    setUser(result.user);
  }

  async function login(email: string, password: string) {
    const result = await api.post<AuthResult>('/api/auth/login', { email, password });
    persistSession(result);
  }

  async function register(email: string, password: string, name?: string) {
    await api.post('/api/auth/register', { email, password, name });
    await login(email, password);
  }

  function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}