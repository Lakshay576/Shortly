import { Request, Response } from 'express';
import * as adminService from '../services/admin.service';
import { asyncHandler } from '../utils/asyncHandler';

export const getStats = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await adminService.getPlatformStats();
  res.status(200).json({ success: true, data: stats });
});

export const getGrowth = asyncHandler(async (req: Request, res: Response) => {
  const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;
  const growth = await adminService.getPlatformGrowth(days);
  res.status(200).json({ success: true, data: growth });
});

export const getTopLinks = asyncHandler(async (req: Request, res: Response) => {
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
  const links = await adminService.getTopLinks(limit);
  res.status(200).json({ success: true, data: links });
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { search, plan, limit, offset } = req.query;
  const result = await adminService.listUsers({
    search: search as string | undefined,
    plan: plan as string | undefined,
    limit: limit ? parseInt(limit as string, 10) : 20,
    offset: offset ? parseInt(offset as string, 10) : 0,
  });
  res.status(200).json({ success: true, data: result });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { plan, role, isActive } = req.body;
  const updated = await adminService.updateUser(id, { plan, role, isActive }, req.user!.userId);
  res.status(200).json({ success: true, data: updated });
});

export const listLinks = asyncHandler(async (req: Request, res: Response) => {
  const { search, trustStatus, isActive, limit, offset } = req.query;
  const result = await adminService.listAllLinks({
    search: search as string | undefined,
    trustStatus: trustStatus as string | undefined,
    isActive: isActive !== undefined ? isActive === 'true' : undefined,
    limit: limit ? parseInt(limit as string, 10) : 20,
    offset: offset ? parseInt(offset as string, 10) : 0,
  });
  res.status(200).json({ success: true, data: result });
});

export const deleteLink = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  await adminService.deleteLink(id);
  res.status(200).json({ success: true, data: { message: 'Link deleted' } });
});

export const setLinkActive = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { isActive } = req.body;
  const updated = await adminService.setLinkActive(id, isActive);
  res.status(200).json({ success: true, data: updated });
});

export const setLinkTrustStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { status } = req.body;
  const updated = await adminService.setLinkTrustStatus(id, status);
  res.status(200).json({ success: true, data: updated });
});

export const listReportedLinks = asyncHandler(async (req: Request, res: Response) => {
  const { limit, offset } = req.query;
  const reports = await adminService.listReportedLinks(
    limit ? parseInt(limit as string, 10) : 20,
    offset ? parseInt(offset as string, 10) : 0
  );
  res.status(200).json({ success: true, data: reports });
});