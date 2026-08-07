export type TrustStatus = 'trusted' | 'unverified' | 'caution' | 'malicious';

export type UserRole = 'user' | 'super_admin';

export interface User {
  id: string;
  email: string;
  name: string | null;
  plan: string;
  role: UserRole;
}

export interface ShortUrl {
  id: string;
  short_code: string;
  shortCode?: string;
  shortUrl: string;
  long_url: string;
  longUrl?: string;
  domain: string;
  is_active: boolean;
  isActive?: boolean;
  expires_at: string | null;
  expiresAt?: string | null;
  click_count: string;
  clickCount?: string;
  trust_status: TrustStatus;
  campaign: string | null;
  created_at: string;
  createdAt?: string;
}

export interface CreateUrlResponse {
  id: string;
  shortCode: string;
  shortUrl: string;
  longUrl: string;
  domain: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface AnalyticsBreakdownItem {
  label: string;
  count: number;
}

export interface AnalyticsResponse {
  urlId: string;
  shortCode: string;
  totalClicks: number;
  uniqueVisitors: number;
  clicksByDay: { day: string; clicks: number }[];
  devices: AnalyticsBreakdownItem[];
  browsers: AnalyticsBreakdownItem[];
  operatingSystems: AnalyticsBreakdownItem[];
  topReferrers: AnalyticsBreakdownItem[];
}

export interface VerifyLinkResponse {
  shortUrl: string;
  destination: string;
  destinationDomain: string | null;
  createdAt: string;
  trustStatus: TrustStatus;
  reasons: string[];
  reportCount: number;
}

export interface ApiErrorShape {
  success: false;
  error: { message: string; details?: unknown };
}