'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Plus, ExternalLink, BarChart3, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { StatusBeacon } from '@/components/StatusBeacon';
import { api, ApiClientError } from '@/lib/api';
import { ShortUrl, CreateUrlResponse } from '@/types/api.types';

export default function DashboardPage() {
  const [urls, setUrls] = useState<ShortUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [longUrl, setLongUrl] = useState('');
  const [customAlias, setCustomAlias] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadUrls = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<ShortUrl[]>('/api/urls/mine');
      setUrls(data);
    } catch {
      // Non-fatal — the table just shows empty; user can still create links
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    loadUrls();
  }, [loadUrls]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await api.post<CreateUrlResponse>('/api/urls', {
        longUrl,
        customAlias: customAlias || undefined,
      });
      setLongUrl('');
      setCustomAlias('');
      setShowForm(false);
      await loadUrls();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Could not create link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(url: ShortUrl) {
    if (!confirm(`Delete ${url.short_code}? This can't be undone.`)) return;
    try {
      await api.delete(`/api/urls/${url.id}`, { domain: url.domain, shortCode: url.short_code });
      setUrls((prev) => prev.filter((u) => u.id !== url.id));
    } catch {
      alert('Could not delete this link.');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-display text-2xl font-semibold">Your links</h1>
          <p className="text-muted text-sm mt-1">
            {urls.length} link{urls.length === 1 ? '' : 's'}
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)}>
          {showForm ? <X className="w-4 h-4 mr-1.5" /> : <Plus className="w-4 h-4 mr-1.5" />}
          {showForm ? 'Cancel' : 'New link'}
        </Button>
      </div>

      {showForm && (
        <Card className="mb-8">
          <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3 items-start">
            <div className="flex-1 w-full">
              <Input
                type="url"
                placeholder="https://example.com/destination"
                value={longUrl}
                onChange={(e) => setLongUrl(e.target.value)}
                required
              />
            </div>
            <div className="w-full sm:w-48">
              <Input
                placeholder="Custom alias (optional)"
                value={customAlias}
                onChange={(e) => setCustomAlias(e.target.value)}
                pattern="[a-zA-Z0-9_-]{3,32}"
              />
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating…' : 'Create'}
            </Button>
          </form>
          {formError && <p className="text-sm text-trust-malicious mt-3">{formError}</p>}
        </Card>
      )}

      {loading ? (
        <p className="text-muted font-mono text-sm">Loading…</p>
      ) : urls.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-muted">No links yet. Create your first one above.</p>
        </Card>
      ) : (
        <div className="border border-line rounded-md overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-line/30 text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-medium">Link</th>
                <th className="hidden sm:table-cell px-4 py-3 font-medium">Trust</th>
                <th className="hidden sm:table-cell px-4 py-3 font-medium">Clicks</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {urls.map((url) => (
                <tr key={url.id} className="border-b border-line last:border-0 hover:bg-line/10">
                  <td className="px-4 py-3">
                    <div className="font-mono text-signal font-medium">{url.short_code}</div>
                    <div className="hidden sm:table-cell text-xs text-muted truncate max-w-xs">{url.long_url}</div>
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3">
                    <StatusBeacon status={url.trust_status} size="sm" />
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3 font-mono">{url.click_count}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">
                    {new Date(url.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <a
                        href={url.shortUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded hover:bg-line/60 text-muted hover:text-ink"
                        aria-label="Open link"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      <Link
                        href={`/dashboard/links/${url.id}`}
                        className="p-1.5 rounded hover:bg-line/60 text-muted hover:text-ink"
                        aria-label="View analytics"
                      >
                        <BarChart3 className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => handleDelete(url)}
                        className="p-1.5 rounded hover:bg-line/60 text-muted hover:text-trust-malicious"
                        aria-label="Delete link"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}