
export function buildShortUrl(protocol: string, domain: string, shortCode: string): string {
  return `${protocol}://${domain}/${shortCode}`;
}