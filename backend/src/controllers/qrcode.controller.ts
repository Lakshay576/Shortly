import { Request, Response } from 'express';
import * as qrcodeService from '../services/qrcode.services';
import { asyncHandler } from '../utils/asyncHandler';

export const getQrCode = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const buffer = await qrcodeService.generateQrCodeForUrl(id, req.protocol);
  res.set('Content-Type', 'image/png');
  res.send(buffer);
});