'use client';

import { useEffect, useState, useCallback } from 'react';
import { Flag } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { StatusBeacon } from '@/components/StatusBeacon';
import { Button } from '@/components/ui/Button';
import { api, ApiClientError } from '@/lib/api';
import { ReportedLink } from '@/types/admin.types';
import { TrustStatus } from '@/types/api.types';

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportedLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<ReportedLink[]>('/api/admin/reports?limit=50');
      setReports(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    load();
  }, [load]);

  async function markMalicious(id: string) {
    setError(null);
    try {
      await api.patch(`/api/admin/links/${id}/trust-status`, { status: 'malicious' });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  async function dismiss(id: string) {
    setError(null);
    try {
      await api.patch(`/api/admin/links/${id}/trust-status`, { status: 'trusted' });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  async function deactivate(id: string) {
    setError(null);
    try {
      await api.patch(`/api/admin/links/${id}/active`, { isActive: false });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Update failed');
    }
  }

  if (loading) return <p className="text-muted font-mono text-sm">Loading…</p>;

  return (
    <div>
      {error && <p className="text-sm text-trust-malicious mb-4">{error}</p>}

      {reports.length === 0 ? (
        <Card className="text-center py-12">
          <Flag className="w-8 h-8 text-muted mx-auto mb-3" />
          <p className="text-muted">No community reports right now — the queue is clear.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => (
            <Card key={r.id}>
              <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                <div className="min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-3 mb-1">
                    <span className="font-mono text-signal font-medium">{r.short_code}</span>
                    <StatusBeacon status={r.trust_status as TrustStatus} size="sm" />
                    <span className="text-xs text-trust-caution font-mono">
                      {r.report_count} report{Number(r.report_count) === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="text-sm text-muted truncate mb-2">{r.long_url}</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {r.reasons.map((reason) => (
                      <span key={reason} className="text-xs bg-line/60 px-2 py-0.5 rounded font-mono">
                        {reason}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-muted">
                    Owner: {r.owner_email || 'anonymous'} · Last reported{' '}
                    {new Date(r.last_reported_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-row sm:flex-col gap-2 shrink-0 w-full sm:w-auto">
                  <Button variant="danger" size="sm" onClick={() => markMalicious(r.id)} className="flex-1 sm:flex-none">
                    Mark malicious
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => deactivate(r.id)} className="flex-1 sm:flex-none">
                    Deactivate
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => dismiss(r.id)} className="flex-1 sm:flex-none">
                    Dismiss (mark trusted)
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}