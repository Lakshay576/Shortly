export interface UrlRow {
  id: string; // BIGINT comes back from pg as string by default
  short_code: string;
  long_url: string;
  user_id: string | null;
  custom_alias: boolean;
  title: string | null;
  domain: string;
  is_active: boolean;
  expires_at: Date | null;
  click_limit: number | null;
  click_count: string;
  campaign: string | null;
  trust_status: 'trusted' | 'unverified' | 'caution' | 'malicious';
  destination_domain: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateShortUrlInput {
  longUrl: string;
  userId?: string | null;
  customAlias?: string | null;
  title?: string | null;
  domain?: string | null;
  expiresAt?: string | null;
  campaign?: string | null;
  protocol?: string;
}

export interface ShortUrlResponse {
  id: string;
  shortCode: string;
  shortUrl: string;
  longUrl: string;
  domain: string;
  expiresAt: Date | null;
  createdAt: Date;
}

// Shape cached in Redis for the redirect hot path
export interface CachedUrlRecord {
  id: string;
  longUrl: string;
  isActive: boolean;
  expiresAt: Date | string | null;
}