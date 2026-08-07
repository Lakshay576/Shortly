'use client';

import { useEffect, useState, useCallback } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { StatusBeacon } from '@/components/StatusBeacon';
import { api, ApiClientError } from '@/lib/api';
import { AdminLink, PaginatedResult } from '@/types/admin.types';
import { TrustStatus } from '@/types/api.types';

const TRUST_STATUSES: TrustStatus[] = ['trusted', 'unverified', 'caution', 'malicious'];
const PAGE_SIZE = 20;

export default function AdminLinksPage() {
  const [result, setResult] = useState<PaginatedResult<AdminLink> | null>(null);
  const [search, setSearch] = useState('');
  const [trustFilter, setTrustFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (trustFilter) params.set('trustStatus', trustFilter);
      if (activeFilter) params.set('isActive', activeFilter);
      params.set('limit', String(PAGE_SIZE));
      params.set('offset', String(offset));
      const data = await api.get<PaginatedResult<AdminLink>>(`/api/admin/links?${params}`);
      setResult(data);
    } finally {
      setLoading(false);
    }
  }, [search, trustFilter, activeFilter, offset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount / filter-change pattern
    load();
  }, [load]);

  async function setTrustStatus(id: string, status: string) {
    setError(null);
    try {
      await api.patch(`/api/admin/links/${id}/trust-status`, { status });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  async function toggleActive(id: string, isActive: boolean) {
    setError(null);
    try {
      await api.patch(`/api/admin/links/${id}/active`, { isActive: !isActive });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  async function deleteLink(id: string, shortCode: string) {
    if (!confirm(`Permanently delete "${shortCode}"? This can't be undone.`)) return;
    setError(null);
    try {
      await api.delete(`/api/admin/links/${id}`);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Delete failed');
    }
  }

  return (
    <div>
      <div className="flex gap-3 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <Input
            placeholder="Search by short code or destination…"
            value={search}
            onChange={(e) => {
              setOffset(0);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <select
          value={trustFilter}
          onChange={(e) => {
            setOffset(0);
            setTrustFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-line rounded bg-white"
        >
          <option value="">All trust levels</option>
          {TRUST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={activeFilter}
          onChange={(e) => {
            setOffset(0);
            setActiveFilter(e.target.value);
          }}
          className="px-3 py-2 text-sm border border-line rounded bg-white"
        >
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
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
                <th className="px-4 py-3 font-medium">Link</th>
                <th className="px-4 py-3 font-medium">Owner</th>
                <th className="px-4 py-3 font-medium">Trust</th>
                <th className="px-4 py-3 font-medium">Reports</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {result?.items.map((link) => (
                <tr key={link.id} className="border-b border-line last:border-0 hover:bg-line/10">
                  <td className="px-4 py-3">
                    <div className="font-mono text-signal">{link.short_code}</div>
                    <div className="text-xs text-muted truncate max-w-xs">{link.long_url}</div>
                  </td>
                  <td className="px-4 py-3 text-muted text-xs">{link.owner_email || 'anonymous'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={link.trust_status}
                      onChange={(e) => setTrustStatus(link.id, e.target.value)}
                      className="text-xs border border-line rounded px-1.5 py-1 bg-white"
                    >
                      {TRUST_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {Number(link.report_count) > 0 ? (
                      <span className="text-trust-caution">{link.report_count}</span>
                    ) : (
                      <span className="text-muted">0</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(link.id, link.is_active)}
                      className={`text-xs px-2 py-1 rounded font-mono ${
                        link.is_active ? 'bg-trust-trusted/10 text-trust-trusted' : 'bg-trust-malicious/10 text-trust-malicious'
                      }`}
                    >
                      {link.is_active ? 'active' : 'deactivated'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => deleteLink(link.id, link.short_code)}
                      className="p-1.5 rounded hover:bg-line/60 text-muted hover:text-trust-malicious"
                      aria-label="Delete link"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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