-- Sample schema for the sql-sample track.
CREATE TABLE customers (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL
);
