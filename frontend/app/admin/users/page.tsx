'use client';

import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { api, ApiClientError } from '@/lib/api';
import { AdminUser, PaginatedResult } from '@/types/admin.types';
import { useAuth } from '@/lib/auth-context';

const PLANS = ['free', 'pro', 'enterprise'];
const ROLES = ['user', 'super_admin'];
const PAGE_SIZE = 20;

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [result, setResult] = useState<PaginatedResult<AdminUser> | null>(null);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (planFilter) params.set('plan', planFilter);
      params.set('limit', String(PAGE_SIZE));
      params.set('offset', String(offset));
      const data = await api.get<PaginatedResult<AdminUser>>(`/api/admin/users?${params}`);
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [search, planFilter, offset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount / filter-change pattern
    load();
  }, [load]);

  async function updateField(id: string, field: 'plan' | 'role' | 'isActive', value: string | boolean) {
    setError(null);
    try {
      await api.patch(`/api/admin/users/${id}`, { [field]: value });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  return (
    <div>
      <div className="flex gap-3 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <Input
            placeholder="Search by email or name…"
            value={search}
            onChange={(e) => {
              setOffset(0);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => {
            setOffset(0);
            setPlanFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-line rounded bg-white"
        >
          <option value="">All plans</option>
          {PLANS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-trust-malicious mb-4">{error}</p>}

      {loading ? (
        <p className="text-muted font-mono text-sm">Loading…</p>
      ) : (
        <Card className="p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-line/30 text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Links</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {result?.items.map((u) => (
                <tr key={u.id} className="border-b border-line last:border-0 hover:bg-line/10">
                  <td className="px-4 py-3">
                    <div className="font-medium">{u.name || '—'}</div>
                    <div className="text-xs text-muted">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.plan}
                      onChange={(e) => updateField(u.id, 'plan', e.target.value)}
                      className="text-xs border border-line rounded px-1.5 py-1 bg-white"
                    >
                      {PLANS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={u.id === currentUser?.id}
                      onChange={(e) => updateField(u.id, 'role', e.target.value)}
                      className="text-xs border border-line rounded px-1.5 py-1 bg-white disabled:opacity-50"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono">{u.link_count}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => updateField(u.id, 'isActive', !u.is_active)}
                      disabled={u.id === currentUser?.id}
                      className={`text-xs px-2 py-1 rounded font-mono disabled:opacity-50 ${
                        u.is_active ? 'bg-trust-trusted/10 text-trust-trusted' : 'bg-trust-malicious/10 text-trust-malicious'
                      }`}
                    >
                      {u.is_active ? 'active' : 'suspended'}
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {result && result.total > PAGE_SIZE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-line text-sm">
              <span className="text-muted">
                {offset + 1}–{Math.min(offset + PAGE_SIZE, result.total)} of {result.total}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  className="text-signal disabled:text-muted disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  disabled={offset + PAGE_SIZE >= result.total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  className="text-signal disabled:text-muted disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}