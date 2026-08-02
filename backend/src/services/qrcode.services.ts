import QRCode from 'qrcode';
import * as urlRepo from '../repositories/url.repository';
import { buildShortUrl } from '../utils/urlBuilder';
import { ApiError } from '../utils/ApiError';

/**
 * Generates a QR code as a PNG buffer for a given link's short URL.
 * No ownership check here deliberately — QR codes for a short link are
 * meant to be shareable/public in the same way the short link itself is
 * (anyone with the short code can already resolve where it goes).
 */
export async function generateQrCodeForUrl(id: string, protocol: string): Promise<Buffer> {
  const url = await urlRepo.findById(id);
  if (!url) {
    throw ApiError.notFound('Link not found');
  }

  const shortUrl = buildShortUrl(protocol, url.domain, url.short_code);
  return QRCode.toBuffer(shortUrl, {
    type: 'png',
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M',
  });
}