-- Phase 3: Database Index Optimization
-- Purpose: Improve query performance for student/teacher booking history,
--          duplicate/conflict checks, and filtered tutor discovery.
-- Safety: Non-destructive (adds indexes only; preserves all existing tables and rows).

USE merotutor;

ALTER TABLE bookings
  ADD INDEX idx_bookings_student_status_created (student_id, status, created_at),
  ADD INDEX idx_bookings_teacher_status_created (teacher_id, status, created_at);

ALTER TABLE teacher_applications
  ADD INDEX idx_teacher_status_mode_rate (status, mode, rate);

-- Rollback instructions:
-- ALTER TABLE bookings
--   DROP INDEX idx_bookings_student_status_created,
--   DROP INDEX idx_bookings_teacher_status_created;
-- ALTER TABLE teacher_applications
--   DROP INDEX idx_teacher_status_mode_rate;
