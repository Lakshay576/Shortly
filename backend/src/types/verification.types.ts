export type TrustStatus = 'trusted' | 'unverified' | 'caution' | 'malicious';

export type ReportReason = 'phishing' | 'malware' | 'spam' | 'scam' | 'other';

export interface VerifyLinkResponse {
  shortUrl: string;
  destination: string;
  destinationDomain: string | null;
  createdAt: Date;
  trustStatus: TrustStatus;
  reasons: string[];
  reportCount: number;
}

export interface TrustEvaluation {
  status: TrustStatus;
  reasons: string[];
}