CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('admin', 'parking_attendant', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parkings (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  parking_name VARCHAR(200) NOT NULL,
  total_spaces INTEGER NOT NULL CHECK (total_spaces >= 0),
  available_spaces INTEGER NOT NULL CHECK (available_spaces >= 0),
  location VARCHAR(255) NOT NULL,
  fee_per_hour NUMERIC(12, 2) NOT NULL CHECK (fee_per_hour >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS car_entries (
  id BIGSERIAL PRIMARY KEY,
  ticket_number VARCHAR(80) NOT NULL UNIQUE,
  plate_number VARCHAR(50) NOT NULL,
  parking_id BIGINT NOT NULL REFERENCES parkings(id) ON DELETE RESTRICT,
  entry_datetime TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  exit_datetime TIMESTAMPTZ NULL,
  charged_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  duration_hours NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_by BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
  exited_by BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_car_entries_parking_id ON car_entries(parking_id);
CREATE INDEX IF NOT EXISTS idx_car_entries_entry_datetime ON car_entries(entry_datetime);
CREATE INDEX IF NOT EXISTS idx_car_entries_exit_datetime ON car_entries(exit_datetime);
CREATE INDEX IF NOT EXISTS idx_parkings_code ON parkings(code);

