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
