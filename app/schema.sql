CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS snapshots (
  dataset text PRIMARY KEY, revision uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS resources (
  id text PRIMARY KEY, dataset text NOT NULL REFERENCES snapshots(dataset),
  payload jsonb NOT NULL, location geography(Point,4326)
);
CREATE INDEX IF NOT EXISTS resource_location ON resources USING gist(location);
CREATE INDEX IF NOT EXISTS resource_dataset ON resources(dataset);
CREATE TABLE IF NOT EXISTS corrections (
  receipt uuid PRIMARY KEY, resource_id text NOT NULL, dataset text NOT NULL,
  resource_name text NOT NULL, field text NOT NULL, description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
