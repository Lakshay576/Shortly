import { Request, Response } from 'express';
import crypto from 'crypto';
import * as verificationService from '../services/verification.service';
import { asyncHandler } from '../utils/asyncHandler';
// import { config } from '../config/env';

function hashIp(ip: string | undefined): string | undefined {
  if (!ip) return undefined;
  return crypto.createHash('sha256').update(ip).digest('hex');
}

export const verifyLink = asyncHandler(async (req: Request, res: Response) => {
  const code = req.params.code as string;
  const domain = (req.query.domain as string) || req.hostname;

  const result = await verificationService.verifyLink(domain, code);
  res.status(200).json({ success: true, data: result });
});

export const reportLink = asyncHandler(async (req: Request, res: Response) => {
  const code = req.params.code as string;
  const domain = (req.body.domain as string) || req.hostname;
  const { reason } = req.body;

  const result = await verificationService.reportLink(domain, code, reason, hashIp(req.ip));
  res.status(200).json({ success: true, data: result });
});