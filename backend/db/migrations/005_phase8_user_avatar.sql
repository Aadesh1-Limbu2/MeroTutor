-- Phase 8: User Profile Image Upload
-- Purpose: Store profile image filename reference on users table (for students, teachers, and admins).
-- Safety: Non-destructive (adds a nullable column only; preserves all existing user records).

USE merotutor;

ALTER TABLE users
  ADD COLUMN avatar_path VARCHAR(255) NULL AFTER bio;

-- Rollback instructions:
-- ALTER TABLE users
--   DROP COLUMN avatar_path;
