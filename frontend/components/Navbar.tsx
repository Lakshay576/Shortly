'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Button } from './ui/Button';

export function Navbar() {
  const { user, logout, loading } = useAuth();

  return (
    <nav className="border-b border-line bg-paper">
      <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="font-display font-semibold text-lg tracking-tight">
          Shortly
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <Link href="/verify" className="text-muted hover:text-ink transition-colors">
            Verify a link
          </Link>
          {!loading && user && (
            <>
              <Link href="/dashboard" className="text-muted hover:text-ink transition-colors">
                Dashboard
              </Link>
              <Button variant="ghost" size="sm" onClick={logout}>
                Log out
              </Button>
            </>
          )}
          {!loading && !user && (
            <>
              <Link href="/login" className="text-muted hover:text-ink transition-colors">
                Log in
              </Link>
              <Link href="/register">
                <Button size="sm">Sign up</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}