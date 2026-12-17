-- Adds anonymous visitor counting; does not change existing accounts or places.
USE explore_ara;
CREATE TABLE IF NOT EXISTS explore_daily_visits (
  visit_day DATE NOT NULL,
  visitor_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (visit_day, visitor_hash)
) ENGINE=InnoDB;
