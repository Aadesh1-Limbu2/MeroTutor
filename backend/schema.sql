CREATE DATABASE IF NOT EXISTS merotutor CHARACTER SET utf8mb4;
USE merotutor;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('student','teacher','admin') NOT NULL DEFAULT 'student',
  token_version INT NOT NULL DEFAULT 0,
  email_updates TINYINT(1) NOT NULL DEFAULT 1,
  class_reminders TINYINT(1) NOT NULL DEFAULT 1,
  phone VARCHAR(20) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  bio TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS teacher_applications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  phone VARCHAR(20),
  mode ENUM('online','offline','both') NOT NULL,
  city VARCHAR(100),
  qualification VARCHAR(150),
  institution VARCHAR(150) DEFAULT '',
  field_of_study VARCHAR(150) DEFAULT '',
  graduation_year INT NULL,
  experience INT,
  rate INT,
  languages VARCHAR(150),
  bio TEXT,
  methodology TEXT,
  avatar_path VARCHAR(255) NULL,
  certificate_path VARCHAR(255) NULL,
  certificate_name VARCHAR(150) NULL,
  verification_status ENUM('unsubmitted','pending','verified','rejected') NOT NULL DEFAULT 'unsubmitted',
  verification_reason VARCHAR(500) NULL,
  verified_by INT NULL,
  verified_at TIMESTAMP NULL,
  status ENUM('pending','approved','rejected') DEFAULT 'pending',
  rejection_reason VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_teacher_status (status, created_at),
  INDEX idx_teacher_status_mode_rate (status, mode, rate),
  INDEX idx_teacher_verification (verification_status, created_at)
);

-- one row per course a teacher offers (searchable and indexed instead of a JSON text column)
CREATE TABLE IF NOT EXISTS teacher_courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  teacher_id INT NOT NULL,
  name VARCHAR(60) NOT NULL,
  UNIQUE KEY uq_teacher_course (teacher_id, name),
  INDEX idx_course_name (name),
  FOREIGN KEY (teacher_id) REFERENCES teacher_applications(id) ON DELETE CASCADE
);

-- one row per available day
CREATE TABLE IF NOT EXISTS teacher_availability (
  teacher_id INT NOT NULL,
  day ENUM('Sun','Mon','Tue','Wed','Thu','Fri','Sat') NOT NULL,
  PRIMARY KEY (teacher_id, day),
  FOREIGN KEY (teacher_id) REFERENCES teacher_applications(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  teacher_id INT NOT NULL,
  subject VARCHAR(100) NOT NULL,
  mode ENUM('online','offline') NOT NULL,
  preferred_days TEXT,
  preferred_time VARCHAR(50),
  message TEXT,
  status ENUM('pending','accepted','declined','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (teacher_id) REFERENCES teacher_applications(id) ON DELETE CASCADE,
  INDEX idx_bookings_student (student_id),
  INDEX idx_bookings_teacher (teacher_id),
  INDEX idx_bookings_student_status_created (student_id, status, created_at),
  INDEX idx_bookings_teacher_status_created (teacher_id, status, created_at)
);

CREATE TABLE IF NOT EXISTS support_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  email VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_support_created (created_at)
);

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
