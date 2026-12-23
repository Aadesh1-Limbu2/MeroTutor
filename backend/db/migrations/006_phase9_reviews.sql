-- Phase 9: Ratings & Reviews System
-- Purpose: Add 'completed' booking status and create reviews table with unique booking constraint.
-- Safety: Non-destructive (preserves all existing bookings and records).

USE merotutor;

ALTER TABLE bookings
  MODIFY COLUMN status ENUM('pending','accepted','declined','cancelled','completed') NOT NULL DEFAULT 'pending';

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  student_id INT NOT NULL,
  teacher_id INT NOT NULL,
  rating TINYINT NOT NULL,
  title VARCHAR(120) DEFAULT '',
  comment TEXT NOT NULL,
  status ENUM('published','hidden') NOT NULL DEFAULT 'published',
  moderated_by INT NULL,
  moderated_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_booking (booking_id),
  INDEX idx_reviews_teacher_status (teacher_id, status, created_at),
  INDEX idx_reviews_student (student_id),
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teacher_applications(id) ON DELETE CASCADE,
  FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
);

-- Rollback instructions:
-- DROP TABLE IF EXISTS reviews;
-- ALTER TABLE bookings
--   MODIFY COLUMN status ENUM('pending','accepted','declined','cancelled') NOT NULL DEFAULT 'pending';
