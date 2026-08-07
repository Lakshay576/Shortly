'use client';

import { useEffect, useState, useCallback } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Card } from '@/components/ui/Card';
import { StatusBeacon } from '@/components/StatusBeacon';
import { api } from '@/lib/api';
import { PlatformStats, PlatformGrowth, TopLink } from '@/types/admin.types';
import { TrustStatus } from '@/types/api.types';

function StatCard({ label, value, sublabel }: { label: string; value: string | number; sublabel?: string }) {
  return (
    <Card>
      <p className="text-xs uppercase tracking-wide text-muted mb-1">{label}</p>
      <p className="font-mono text-2xl font-medium">{value}</p>
      {sublabel && <p className="text-xs text-muted mt-1">{sublabel}</p>}
    </Card>
  );
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [growth, setGrowth] = useState<PlatformGrowth | null>(null);
  const [topLinks, setTopLinks] = useState<TopLink[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [statsData, growthData, topLinksData] = await Promise.all([
        api.get<PlatformStats>('/api/admin/stats'),
        api.get<PlatformGrowth>('/api/admin/stats/growth?days=30'),
        api.get<TopLink[]>('/api/admin/stats/top-links?limit=10'),
      ]);
      setStats(statsData);
      setGrowth(growthData);
      setTopLinks(topLinksData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- standard fetch-on-mount pattern
    load();
  }, [load]);

  if (loading || !stats) {
    return <p className="text-muted font-mono text-sm">Loading…</p>;
  }

  const chartData = (growth?.clicksByDay || []).map((d) => ({
    day: new Date(d.day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    clicks: d.clicks,
  }));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Total Users" value={stats.totalUsers} sublabel={`+${stats.newUsersLast7Days} this week`} />
        <StatCard label="Total Links" value={stats.totalLinks} sublabel={`${stats.activeLinks} active`} />
        <StatCard label="Total Clicks" value={stats.totalClicks} />
        <StatCard label="Unique Visitors" value={stats.totalUniqueVisitors} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Community Reports" value={stats.totalReports} />
        <StatCard label="New Links (7 days)" value={stats.newLinksLast7Days} />
      </div>

      <Card>
        <h3 className="font-display font-semibold text-sm mb-4">Platform clicks — last 30 days</h3>
        {chartData.length === 0 ? (
          <p className="text-sm text-muted py-8 text-center">No click data yet</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="adminClicksGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2954E5" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#2954E5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E4E0" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ fontSize: 12, fontFamily: 'monospace', borderRadius: 6, border: '1px solid #E5E4E0' }} />
              <Area type="monotone" dataKey="clicks" stroke="#2954E5" strokeWidth={2} fill="url(#adminClicksGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <h3 className="font-display font-semibold text-sm mb-4">Users by plan</h3>
          <div className="space-y-2">
            {stats.usersByPlan.map((p) => (
              <div key={p.plan} className="flex justify-between text-sm">
                <span className="capitalize">{p.plan}</span>
                <span className="font-mono text-muted">{p.count}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h3 className="font-display font-semibold text-sm mb-4">Links by trust status</h3>
          <div className="space-y-2">
            {stats.linksByTrustStatus.map((s) => (
              <div key={s.status} className="flex justify-between items-center text-sm">
                <StatusBeacon status={s.status as TrustStatus} size="sm" />
                <span className="font-mono text-muted">{s.count}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <h3 className="font-display font-semibold text-sm mb-4">Top links by clicks</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted border-b border-line">
              <th className="pb-2 font-medium">Link</th>
              <th className="pb-2 font-medium">Owner</th>
              <th className="pb-2 font-medium">Trust</th>
              <th className="pb-2 font-medium text-right">Clicks</th>
            </tr>
          </thead>
          <tbody>
            {topLinks.map((link) => (
              <tr key={link.id} className="border-b border-line last:border-0">
                <td className="py-2">
                  <span className="font-mono text-signal">{link.short_code}</span>
                  <span className="text-xs text-muted ml-2 truncate">{link.long_url}</span>
                </td>
                <td className="py-2 text-muted">{link.owner_email || 'anonymous'}</td>
                <td className="py-2">
                  <StatusBeacon status={link.trust_status as TrustStatus} size="sm" showLabel={false} />
                </td>
                <td className="py-2 text-right font-mono">{link.click_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}