-- Non-destructive setup. If you already use another database, change the
-- database name in both these first two statements and .env (DB_NAME).
CREATE DATABASE IF NOT EXISTS explore_ara CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE explore_ara;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS places (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  location VARCHAR(255) NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  image_url VARCHAR(2048),
  FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Dedicated auth tables avoid overwriting any existing users table.
CREATE TABLE IF NOT EXISTS explore_users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(200) NOT NULL,
  role ENUM('user','admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS explore_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES explore_users(id) ON DELETE CASCADE,
  INDEX (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO categories (name) SELECT 'Historical' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='historical');
INSERT INTO categories (name) SELECT 'Religious' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='religious');
INSERT INTO categories (name) SELECT 'Educational' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='educational');
INSERT INTO categories (name) SELECT 'Food' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='food');
INSERT INTO categories (name) SELECT 'Hotels' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='hotels');
INSERT INTO categories (name) SELECT 'Tourism' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='tourism');
-- Safe to rerun; preserves existing accounts, sessions and public places.
USE explore_ara;
CREATE TABLE IF NOT EXISTS place_submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id INT UNSIGNED NOT NULL,
  published_place_id BIGINT UNSIGNED NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  location VARCHAR(255) NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  image_url VARCHAR(2048),
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  review_note VARCHAR(500) NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (owner_id), INDEX (status),
  FOREIGN KEY (owner_id) REFERENCES explore_users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO categories (name) SELECT 'Shops' WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name)='shops');
-- Adds anonymous visitor counting; does not change existing accounts or places.
USE explore_ara;
CREATE TABLE IF NOT EXISTS explore_daily_visits (
  visit_day DATE NOT NULL,
  visitor_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (visit_day, visitor_hash)
) ENGINE=InnoDB;
