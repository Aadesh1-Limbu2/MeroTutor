-- Phase 5: Teacher Profile & Certificate Verification Improvements
-- Purpose: Add educational details, methodology, avatar reference, and
--          admin-controlled certificate verification fields to teacher_applications.
-- Safety: Non-destructive (adds columns, FK, and index only; preserves all existing rows).

USE merotutor;

ALTER TABLE teacher_applications
  ADD COLUMN institution VARCHAR(150) DEFAULT '' AFTER qualification,
  ADD COLUMN field_of_study VARCHAR(150) DEFAULT '' AFTER institution,
  ADD COLUMN graduation_year INT NULL AFTER field_of_study,
  ADD COLUMN methodology TEXT AFTER bio,
  ADD COLUMN avatar_path VARCHAR(255) NULL AFTER methodology,
  ADD COLUMN certificate_path VARCHAR(255) NULL AFTER avatar_path,
  ADD COLUMN certificate_name VARCHAR(150) NULL AFTER certificate_path,
  ADD COLUMN verification_status ENUM('unsubmitted','pending','verified','rejected') NOT NULL DEFAULT 'unsubmitted' AFTER certificate_name,
  ADD COLUMN verification_reason VARCHAR(500) NULL AFTER verification_status,
  ADD COLUMN verified_by INT NULL AFTER verification_reason,
  ADD COLUMN verified_at TIMESTAMP NULL AFTER verified_by,
  ADD INDEX idx_teacher_verification (verification_status, created_at),
  ADD CONSTRAINT fk_teacher_verified_by FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL;

-- Rollback instructions:
-- ALTER TABLE teacher_applications
--   DROP FOREIGN KEY fk_teacher_verified_by,
--   DROP INDEX idx_teacher_verification,
--   DROP COLUMN verified_at,
--   DROP COLUMN verified_by,
--   DROP COLUMN verification_reason,
--   DROP COLUMN verification_status,
--   DROP COLUMN certificate_name,
--   DROP COLUMN certificate_path,
--   DROP COLUMN avatar_path,
--   DROP COLUMN methodology,
--   DROP COLUMN graduation_year,
--   DROP COLUMN field_of_study,
--   DROP COLUMN institution;
