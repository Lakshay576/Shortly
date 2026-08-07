'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/Navbar';

const TABS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/links', label: 'Links' },
  { href: '/admin/reports', label: 'Reports' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // This is a UX convenience, NOT the actual security boundary — every
    // admin API call is independently re-checked against the database by
    // the backend's requireAdmin middleware. A non-admin who bypasses
    // this redirect (e.g. via devtools) still can't call any admin
    // endpoint successfully.
    if (!loading && (!user || user.role !== 'super_admin')) {
      router.push('/');
    }
  }, [loading, user, router]);

  if (loading || !user || user.role !== 'super_admin') {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-6 pt-20">
          <p className="text-muted font-mono text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-5xl mx-auto px-6 pt-8">
        <h1 className="font-display text-2xl font-semibold mb-1">Admin</h1>
        <p className="text-muted text-sm mb-6">Platform-wide management — visible only to super admins.</p>
        <nav className="flex gap-1 border-b border-line mb-8">
          {TABS.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className="px-4 py-2 text-sm text-muted hover:text-ink border-b-2 border-transparent hover:border-line -mb-px transition-colors"
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
      <main className="max-w-5xl mx-auto px-6 pb-10">{children}</main>
    </div>
  );
}