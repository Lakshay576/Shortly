export interface ClickEvent {
  urlId: string;
  ip?: string;
  userAgent?: string;
  referrer?: string | null;
  timestamp: string;
}