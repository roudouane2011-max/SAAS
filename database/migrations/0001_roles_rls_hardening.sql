-- 0001 — Roles + FORCE RLS hardening (Postgres-core realistic phase, 2026-12-27)
-- Prerequisite: database/schema.sql (41 tables, baseline) already applied.
-- Safe/idempotent: no data is dropped or rewritten. JSON stays source of truth
-- in this phase; these migrations only prepare a tenant-safe Postgres core.
--
-- Roles:
--   elgolea_app       NOLOGIN group role, NOBYPASSRLS. The application login
--                     user is created by the operator and granted membership:
--                       CREATE ROLE elgolea_login LOGIN PASSWORD '...';
--                       GRANT elgolea_app TO elgolea_login;
--                     The app must NEVER connect as superuser/table owner,
--                     otherwise RLS is bypassed even with FORCE for owners
--                     is prevented, but superusers always bypass RLS.
--   elgolea_migrator  NOLOGIN group role for ETL/migrations (BYPASSRLS so the
--                     deterministic JSON->PG load can write every tenant;
--                     granted only to the operator's migration login).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elgolea_app') THEN
    CREATE ROLE elgolea_app NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elgolea_migrator') THEN
    CREATE ROLE elgolea_migrator NOLOGIN BYPASSRLS;
  END IF;
END $$;

ALTER ROLE elgolea_app NOBYPASSRLS;
ALTER ROLE elgolea_migrator BYPASSRLS;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  checksum    TEXT NOT NULL,
  applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- current_org_id() already defined by schema.sql; redefine defensively so a
-- missing GUC yields NULL (policies then match zero rows, never error/all).
CREATE OR REPLACE FUNCTION current_org_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.current_org_id', true), '');
$$ LANGUAGE sql STABLE;

-- FORCE RLS on every existing tenant table (any public table carrying
-- organization_id) so even the table owner is subject to policies.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT c.relname AS tbl
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'organization_id' AND NOT a.attisdropped
    WHERE n.nspname = 'public' AND c.relkind = 'r'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', r.tbl);
  END LOOP;
END $$;

-- Least privilege: nothing for PUBLIC, DML for the app role only.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO elgolea_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO elgolea_app;
GRANT ALL ON ALL TABLES IN SCHEMA public TO elgolea_migrator;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO elgolea_migrator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO elgolea_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO elgolea_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO elgolea_migrator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO elgolea_migrator;

INSERT INTO schema_migrations (version, name, checksum)
VALUES ('0001', 'roles_rls_hardening', 'sha256:see-runner')
ON CONFLICT (version) DO NOTHING;
