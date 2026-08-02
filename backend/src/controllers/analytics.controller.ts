import { Request, Response } from 'express';
import * as analyticsService from '../services/analytics.services';
import { asyncHandler } from '../utils/asyncHandler';

export const getAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { days } = req.query;
  const result = await analyticsService.getAnalyticsForUrl(
    id,
    req.user!.userId,
    days ? parseInt(days as string, 10) : 30
  );
  res.status(200).json({ success: true, data: result });
});