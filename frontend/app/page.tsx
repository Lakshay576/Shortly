'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Copy, Check, ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { api, ApiClientError } from '@/lib/api';
import { CreateUrlResponse } from '@/types/api.types';

export default function HomePage() {
  const [longUrl, setLongUrl] = useState('');
  const [customAlias, setCustomAlias] = useState('');
  const [result, setResult] = useState<CreateUrlResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const data = await api.post<CreateUrlResponse>('/api/urls', {
        longUrl,
        customAlias: customAlias || undefined,
      });
      setResult(data);
      setLongUrl('');
      setCustomAlias('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  function copyToClipboard() {
    if (!result) return;
    navigator.clipboard.writeText(result.shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="max-w-2xl mx-auto px-6 pt-20 pb-16">
        <p className="font-mono text-xs uppercase tracking-widest text-signal mb-3">
          Link infrastructure, verified
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight mb-3 text-balance">
          Shorten a link. Know exactly where it goes.
        </h1>
        <p className="text-muted mb-10 max-w-lg">
          Every link gets a trust score the moment it&apos;s created — HTTPS, domain
          reputation, and community reports, checked before anyone clicks.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="longUrl"
            type="url"
            placeholder="https://example.com/a-very-long-url-goes-here"
            value={longUrl}
            onChange={(e) => setLongUrl(e.target.value)}
            required
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <Input
                id="customAlias"
                placeholder="Custom alias (optional)"
                value={customAlias}
                onChange={(e) => setCustomAlias(e.target.value)}
                pattern="[a-zA-Z0-9_-]{3,32}"
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? 'Shortening…' : 'Shorten'}
              {!loading && <ArrowRight className="ml-1.5 w-4 h-4" />}
            </Button>
          </div>
        </form>

        {error && (
          <p className="mt-4 text-sm text-trust-malicious font-mono">{error}</p>
        )}

        {result && (
          <Card className="mt-6 flex items-center justify-between">
            <div className="min-w-0">
              <a
                href={result.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-signal hover:text-signal-hover font-medium truncate block"
              >
                {result.shortUrl.replace(/^https?:\/\//, '')}
              </a>
              <p className="text-xs text-muted truncate mt-1">{result.longUrl}</p>
            </div>
            <button
              onClick={copyToClipboard}
              className="ml-4 shrink-0 p-2 rounded hover:bg-line/60 transition-colors"
              aria-label="Copy short link"
            >
              {copied ? <Check className="w-4 h-4 text-trust-trusted" /> : <Copy className="w-4 h-4 text-muted" />}
            </button>
          </Card>
        )}

        <p className="mt-10 text-sm text-muted">
          Want to manage your links and see click analytics?{' '}
          <Link href="/register" className="text-signal hover:text-signal-hover font-medium">
            Create a free account
          </Link>
        </p>
      </main>
    </div>
  );
}