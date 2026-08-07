export interface PlatformStats {
  totalUsers: number;
  totalLinks: number;
  activeLinks: number;
  totalClicks: number;
  totalUniqueVisitors: number;
  totalReports: number;
  newUsersLast7Days: number;
  newLinksLast7Days: number;
  usersByPlan: { plan: string; count: number }[];
  linksByTrustStatus: { status: string; count: number }[];
}

export interface PlatformGrowth {
  clicksByDay: { day: string; clicks: number }[];
  newUsersByDay: { day: string; count: number }[];
}

export interface TopLink {
  id: string;
  short_code: string;
  long_url: string;
  domain: string;
  click_count: string;
  trust_status: string;
  owner_email: string | null;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  plan: string;
  role: string;
  is_active: boolean;
  created_at: string;
  link_count: string;
}

export interface AdminLink {
  id: string;
  short_code: string;
  long_url: string;
  domain: string;
  is_active: boolean;
  trust_status: string;
  click_count: string;
  owner_email: string | null;
  report_count: string;
  created_at: string;
}

export interface ReportedLink {
  id: string;
  short_code: string;
  long_url: string;
  domain: string;
  trust_status: string;
  is_active: boolean;
  owner_email: string | null;
  report_count: string;
  reasons: string[];
  last_reported_at: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}