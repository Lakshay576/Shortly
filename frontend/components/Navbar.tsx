'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Button } from './ui/Button';

export function Navbar() {
  const { user, logout, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="border-b border-line bg-paper relative">
      <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/" className="font-display font-semibold text-lg tracking-tight" onClick={closeMenu}>
          Shortly
        </Link>

        {/* Desktop links */}
        <div className="hidden sm:flex items-center gap-5 text-sm">
          <Link href="/verify" className="text-muted hover:text-ink transition-colors">
            Verify a link
          </Link>
          {!loading && user && (
            <>
              <Link href="/dashboard" className="text-muted hover:text-ink transition-colors">
                Dashboard
              </Link>
              {user.role === 'super_admin' && (
                <Link href="/admin" className="text-signal hover:text-signal-hover transition-colors font-medium">
                  Admin
                </Link>
              )}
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

        {/* Mobile hamburger button */}
        <button
          onClick={() => setMenuOpen((prev) => !prev)}
          className="sm:hidden p-2 -mr-2 text-ink"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile dropdown panel */}
      {menuOpen && (
        <div className="sm:hidden border-t border-line bg-paper px-6 py-4 flex flex-col gap-4 text-sm">
          <Link href="/verify" className="text-muted hover:text-ink transition-colors" onClick={closeMenu}>
            Verify a link
          </Link>
          {!loading && user && (
            <>
              <Link href="/dashboard" className="text-muted hover:text-ink transition-colors" onClick={closeMenu}>
                Dashboard
              </Link>
              {user.role === 'super_admin' && (
                <Link
                  href="/admin"
                  className="text-signal hover:text-signal-hover transition-colors font-medium"
                  onClick={closeMenu}
                >
                  Admin
                </Link>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  closeMenu();
                  logout();
                }}
                className="self-start"
              >
                Log out
              </Button>
            </>
          )}
          {!loading && !user && (
            <>
              <Link href="/login" className="text-muted hover:text-ink transition-colors" onClick={closeMenu}>
                Log in
              </Link>
              <Link href="/register" onClick={closeMenu}>
                <Button size="sm">Sign up</Button>
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}