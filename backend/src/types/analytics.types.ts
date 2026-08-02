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