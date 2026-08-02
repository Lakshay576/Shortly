'use client';

import { useState } from 'react';
import { ShieldCheck, ShieldAlert, ShieldX, ShieldQuestion, Flag } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBeacon } from '@/components/StatusBeacon';
import { api, ApiClientError } from '@/lib/api';
import { VerifyLinkResponse, TrustStatus } from '@/types/api.types';

const STATUS_ICON: Record<TrustStatus, typeof ShieldCheck> = {
  trusted: ShieldCheck,
  unverified: ShieldQuestion,
  caution: ShieldAlert,
  malicious: ShieldX,
};

const STATUS_MESSAGE: Record<TrustStatus, string> = {
  trusted: 'This link looks safe to open.',
  unverified: "We haven&apos;t fully verified this link yet — proceed with normal caution.",
  caution: 'Some signals here are concerning. Double-check before opening.',
  malicious: 'This link has been flagged as malicious. We recommend not opening it.',
};

const REPORT_REASONS = ['phishing', 'malware', 'spam', 'scam', 'other'] as const;

function parseShortLink(input: string): { domain: string; code: string } | null {
  const trimmed = input.trim();
  try {
    const withProtocol = trimmed.startsWith('http') ? trimmed : `http://${trimmed}`;
    const url = new URL(withProtocol);
    const code = url.pathname.replace(/^\//, '');
    if (!code) return null;
    // url.host (NOT url.hostname) — hostname strips the port, which
    // breaks local dev links where the domain was stored as
    // "localhost:4000". Same bug pattern as the backend's earlier
    // req.hostname vs req.get('host') fix.
    return { domain: url.host, code };
  } catch {
    return null;
  }
}

export default function VerifyPage() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<VerifyLinkResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);
  const [currentCode, setCurrentCode] = useState<{ domain: string; code: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setReportSent(false);

    const parsed = parseShortLink(input);
    if (!parsed) {
      setError('Enter a full short link, e.g. localhost:4000/abc1234');
      return;
    }

    setLoading(true);
    setCurrentCode(parsed);
    try {
      const data = await api.get<VerifyLinkResponse>(
        `/api/verify/${parsed.code}?domain=${encodeURIComponent(parsed.domain)}`
      );
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not verify this link.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReport(reason: (typeof REPORT_REASONS)[number]) {
    if (!currentCode) return;
    try {
      await api.post(`/api/verify/${currentCode.code}/report`, { reason, domain: currentCode.domain });
      setReportSent(true);
    } catch {
      // Silently ignore — reporting is best-effort from the user's perspective
    }
  }

  const Icon = result ? STATUS_ICON[result.trustStatus] : null;

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-xl mx-auto px-6 pt-20 pb-16">
        <p className="font-mono text-xs uppercase tracking-widest text-signal mb-3">Public trust check</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight mb-3">
          Not sure about a link? Check it first.
        </h1>
        <p className="text-muted mb-8">
          Paste any short link below to see where it actually goes and whether it&apos;s been flagged
          — no account needed.
        </p>

        <form onSubmit={handleSubmit} className="flex gap-3">
          <div className="flex-1">
            <Input
              placeholder="e.g. localhost:4000/abc1234"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? 'Checking…' : 'Check'}
          </Button>
        </form>

        {error && <p className="mt-4 text-sm text-trust-malicious font-mono">{error}</p>}

        {result && Icon && (
          <Card className="mt-6">
            <div className="flex items-start gap-4">
              <Icon
                className={
                  result.trustStatus === 'trusted'
                    ? 'w-8 h-8 text-trust-trusted shrink-0'
                    : result.trustStatus === 'caution'
                    ? 'w-8 h-8 text-trust-caution shrink-0'
                    : result.trustStatus === 'malicious'
                    ? 'w-8 h-8 text-trust-malicious shrink-0'
                    : 'w-8 h-8 text-trust-unverified shrink-0'
                }
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <StatusBeacon status={result.trustStatus} />
                </div>
                <p className="text-sm mb-3">{STATUS_MESSAGE[result.trustStatus]}</p>

                <div className="bg-line/30 rounded-md p-3 mb-3">
                  <p className="text-xs text-muted mb-1">Destination</p>
                  <p className="font-mono text-sm break-all">{result.destination}</p>
                </div>

                <ul className="space-y-1 mb-4">
                  {result.reasons.map((reason, i) => (
                    <li key={i} className="text-xs text-muted flex items-center gap-1.5">
                      <span className="w-1 h-1 rounded-full bg-muted" />
                      {reason}
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between pt-3 border-t border-line">
                  <p className="text-xs text-muted font-mono">
                    Created {new Date(result.createdAt).toLocaleDateString()}
                  </p>
                  {reportSent ? (
                    <span className="text-xs text-trust-trusted">Report submitted — thank you</span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <Flag className="w-3.5 h-3.5 text-muted" />
                      <select
                        className="text-xs text-muted bg-transparent outline-none cursor-pointer"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) handleReport(e.target.value as (typeof REPORT_REASONS)[number]);
                        }}
                      >
                        <option value="" disabled>
                          Report this link
                        </option>
                        {REPORT_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}