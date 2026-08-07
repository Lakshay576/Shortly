import * as adminRepo from '../repositories/admin.repository';
import { ApiError } from '../utils/ApiError';

const VALID_PLANS = ['free', 'pro', 'enterprise'];
const VALID_ROLES = ['user', 'super_admin'];
const VALID_TRUST_STATUSES = ['trusted', 'unverified', 'caution', 'malicious'];

export async function getPlatformStats() {
  return adminRepo.getPlatformStats();
}

export async function getPlatformGrowth(days: number) {
  return adminRepo.getPlatformGrowth(days);
}

export async function getTopLinks(limit: number) {
  return adminRepo.getTopLinks(limit);
}

export async function listUsers(params: {
  search?: string;
  plan?: string;
  limit?: number;
  offset?: number;
}) {
  const [items, total] = await Promise.all([
    adminRepo.listUsers(params),
    adminRepo.countUsers(params),
  ]);
  return { items, total, limit: params.limit ?? 20, offset: params.offset ?? 0 };
}

/**
 * Updates a user's plan/role/active-status. Guards against an admin
 * accidentally removing their own admin access or deactivating their
 * own account through this endpoint — that would be a self-inflicted
 * lockout with no way to undo it except direct DB access.
 */
export async function updateUser(
  targetUserId: string,
  updates: { plan?: string; role?: string; isActive?: boolean },
  actingAdminId: string
) {
  if (updates.plan && !VALID_PLANS.includes(updates.plan)) {
    throw ApiError.badRequest(`plan must be one of: ${VALID_PLANS.join(', ')}`);
  }
  if (updates.role && !VALID_ROLES.includes(updates.role)) {
    throw ApiError.badRequest(`role must be one of: ${VALID_ROLES.join(', ')}`);
  }

  if (targetUserId === actingAdminId) {
    if (updates.role && updates.role !== 'super_admin') {
      throw ApiError.badRequest('You cannot remove your own admin role');
    }
    if (updates.isActive === false) {
      throw ApiError.badRequest('You cannot deactivate your own account');
    }
  }

  const updated = await adminRepo.adminUpdateUser(targetUserId, updates);
  if (!updated) {
    throw ApiError.notFound('User not found');
  }
  return updated;
}

export async function listAllLinks(params: {
  search?: string;
  trustStatus?: string;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}) {
  if (params.trustStatus && !VALID_TRUST_STATUSES.includes(params.trustStatus)) {
    throw ApiError.badRequest(`trustStatus must be one of: ${VALID_TRUST_STATUSES.join(', ')}`);
  }
  const [items, total] = await Promise.all([
    adminRepo.listAllLinks(params),
    adminRepo.countAllLinks(params),
  ]);
  return { items, total, limit: params.limit ?? 20, offset: params.offset ?? 0 };
}

export async function deleteLink(id: string) {
  const deleted = await adminRepo.adminDeleteLink(id);
  if (!deleted) {
    throw ApiError.notFound('Link not found');
  }
}

export async function setLinkActive(id: string, isActive: boolean) {
  const updated = await adminRepo.adminSetLinkActive(id, isActive);
  if (!updated) {
    throw ApiError.notFound('Link not found');
  }
  return updated;
}

export async function setLinkTrustStatus(id: string, status: string) {
  if (!VALID_TRUST_STATUSES.includes(status)) {
    throw ApiError.badRequest(`status must be one of: ${VALID_TRUST_STATUSES.join(', ')}`);
  }
  const updated = await adminRepo.adminSetLinkTrustStatus(id, status);
  if (!updated) {
    throw ApiError.notFound('Link not found');
  }
  return updated;
}

export async function listReportedLinks(limit: number, offset: number) {
  return adminRepo.listReportedLinks(limit, offset);
}