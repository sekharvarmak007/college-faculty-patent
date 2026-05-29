-- ============================================================
--  College Patents Portal — Database Schema
--  Run this in MySQL Workbench or mysql CLI:
--    mysql -u root -p < schema.sql
-- ============================================================

-- 1. Create the database
CREATE DATABASE IF NOT EXISTS `patent`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `patent`;

-- ============================================================
-- 2. admins
-- ============================================================
CREATE TABLE IF NOT EXISTS admins (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    email        VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role         ENUM('super_admin', 'sub_admin') NOT NULL,
    department   VARCHAR(255) DEFAULT NULL,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by   INT DEFAULT NULL,
    FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL,
    INDEX idx_email      (email),
    INDEX idx_role       (role),
    INDEX idx_department (department)
);

-- ============================================================
-- 3. patents
-- ============================================================
CREATE TABLE IF NOT EXISTS patents (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    facultyName       TEXT,
    email             TEXT,
    department        VARCHAR(255),
    designation       TEXT,
    caste             VARCHAR(10),
    patentId          TEXT,
    patentTitle       TEXT,
    authors           TEXT,
    coApplicants      TEXT,
    patentType        ENUM('Utility', 'Design') DEFAULT 'Utility',
    approvalType      TEXT,
    filingDate        DATE,
    publishingDate    DATE,
    grantingDate      DATE,
    documentLink      TEXT,
    grantDocumentLink TEXT,
    created_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_department  (department),
    INDEX idx_patentId    (patentId(255)),
    INDEX idx_email       (email(255)),
    FULLTEXT INDEX idx_facultyName  (facultyName),
    FULLTEXT INDEX idx_patentTitle  (patentTitle)
);

-- ============================================================
-- 4. audit_logs
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_email TEXT,
    action     TEXT,
    details    TEXT,
    timestamp  DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_timestamp (timestamp)
);

-- ============================================================
-- 5. Seed: Super Admin  (password = Admin@123)
--    The backend hashes the password with bcrypt.
--    Replace the hash below only if you change the password,
--    OR just let the backend auto-seed on first startup.
-- ============================================================
-- INSERT INTO admins (email, password_hash, role, department, created_by)
-- VALUES ('admin@nriit.edu.in', '<bcrypt-hash-here>', 'super_admin', NULL, NULL);

-- ============================================================
-- Done!  The backend will auto-seed the super admin on startup.
-- ============================================================
