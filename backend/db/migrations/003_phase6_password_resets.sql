-- Phase 6: Password Recovery & Reset Tokens
-- Purpose: Store SHA-256 hashes of single-use, time-limited password reset tokens.
-- Safety: Non-destructive (adds a new table only; preserves all existing tables and user rows).

USE merotutor;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_reset_token_hash (token_hash),
  INDEX idx_reset_user_active (user_id, used_at, expires_at)
);

-- Rollback instructions:
-- DROP TABLE IF EXISTS password_reset_tokens;
