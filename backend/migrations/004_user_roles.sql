-- =========================================================
-- Phase 7 - User Roles (super admin support)
-- =========================================================

ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user';
-- role values: user | super_admin

CREATE INDEX idx_users_role ON users (role) WHERE role != 'user';