-- Phase 7: Email Notification Delivery Log
-- Purpose: Track email notifications sent, skipped (by preference), or failed without storing sensitive data.
-- Safety: Non-destructive (adds a new table only; preserves all existing tables and user preferences).

USE merotutor;

CREATE TABLE IF NOT EXISTS notification_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  type VARCHAR(60) NOT NULL,
  related_id INT NULL,
  status ENUM('sent','failed','skipped') NOT NULL,
  error_code VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_notif_user_type (user_id, type, created_at),
  INDEX idx_notif_status (status, created_at)
);

-- Rollback instructions:
-- DROP TABLE IF EXISTS notification_logs;
