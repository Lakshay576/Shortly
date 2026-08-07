'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, Copy, Check } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { StatusBeacon } from '@/components/StatusBeacon';
import { api, API_URL } from '@/lib/api';
import { ShortUrl, AnalyticsResponse } from '@/types/api.types';

function StatBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted mb-1">{label}</p>
      <p className="font-mono text-sm md:text-2xl font-medium">{value}</p>
    </div>
  );
}

function BreakdownList({ title, items }: { title: string; items: { label: string; count: number }[] }) {
  const total = items.reduce((sum, i) => sum + i.count, 0) || 1;
  return (
    <Card>
      <h3 className="font-display font-semibold text-sm mb-4">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted">No data yet</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex justify-between text-sm mb-1">
                <span className="truncate max-w-[70%]">{item.label}</span>
                <span className="font-mono text-muted">{item.count}</span>
              </div>
              <div className="h-1.5 bg-line rounded-full overflow-hidden">
                <div
                  className="h-full bg-signal rounded-full"
                  style={{ width: `${(item.count / total) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}


export default function LinkDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [url, setUrl] = useState<ShortUrl | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [urlData, analyticsData] = await Promise.all([
        api.get<ShortUrl>(`/api/urls/${params.id}`),
        api.get<AnalyticsResponse>(`/api/urls/${params.id}/analytics?days=30`),
      ]);
      setUrl(urlData);
      setAnalytics(analyticsData);
    } catch {
      setError('Could not load this link. It may not exist or you may not have access.');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    load();
  }, [load]);

  if (loading) {
    return <p className="text-muted font-mono text-sm">Loading…</p>;
  }

  if (error || !url || !analytics) {
    return (
      <div>
        <p className="text-trust-malicious text-sm mb-4">{error || 'Link not found.'}</p>
        <button onClick={() => router.push('/dashboard')} className="text-signal text-sm font-medium">
          ← Back to dashboard
        </button>
      </div>
    );
  }

  const chartData = analytics.clicksByDay.map((d) => ({
    day: new Date(d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    clicks: d.clicks,
  }));

  return (
    <div>
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back to dashboard
      </Link>

      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="font-mono text-2xl font-medium text-signal">{url.short_code}</h1>
            <StatusBeacon status={url.trust_status} />
          </div>
          <div className="flex items-center gap-2 mb-1.5">
            <a
              href={url.shortUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm text-ink hover:text-signal"
            >
              {url.shortUrl.replace(/^https?:\/\//, '')}
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(url.shortUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="p-1 rounded hover:bg-line/60"
              aria-label="Copy short link"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-trust-trusted" /> : <Copy className="w-3.5 h-3.5 text-muted" />}
            </button>
          </div>
          <p className="text-muted text-sm truncate max-w-lg">{url.long_url}</p>
        </div>
        <a
          href={`${API_URL}/api/urls/${url.id}/qrcode`}
          download={`${url.short_code}-qr.png`}
          className="flex flex-col items-center gap-2"
        >
          <img
            src={`${API_URL}/api/urls/${url.id}/qrcode`}
            alt={`QR code for ${url.short_code}`}
            className="w-24 h-24 border border-line rounded-md"
          />
          <span className="text-xs text-muted flex items-center gap-1">
            <Download className="w-3 h-3" /> Save
          </span>
        </a>
      </div>

      <div className="grid grid-cols-3 gap-6 mb-8">
        <Card>
          <StatBlock label="Total clicks" value={analytics.totalClicks} />
        </Card>
        <Card>
          <StatBlock label="Unique visitors" value={analytics.uniqueVisitors} />
        </Card>
        <Card>
          <StatBlock label="Created" value={new Date(url.created_at).toLocaleDateString()} />
        </Card>
      </div>

      <Card className="mb-8">
        <h3 className="font-display font-semibold text-sm mb-4">Clicks — last 30 days</h3>
        {chartData.length === 0 ? (
          <p className="text-sm text-muted py-8 text-center">No clicks recorded yet</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="clicksGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2954E5" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#2954E5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E4E0" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ fontSize: 12, fontFamily: 'monospace', borderRadius: 6, border: '1px solid #E5E4E0' }}
              />
              <Area type="monotone" dataKey="clicks" stroke="#2954E5" strokeWidth={2} fill="url(#clicksGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-6">
        <BreakdownList title="Devices" items={analytics.devices} />
        <BreakdownList title="Browsers" items={analytics.browsers} />
        <BreakdownList title="Operating systems" items={analytics.operatingSystems} />
        <BreakdownList title="Top referrers" items={analytics.topReferrers} />
      </div>
    </div>
  );
}