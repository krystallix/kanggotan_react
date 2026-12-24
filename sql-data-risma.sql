-- ============================================================================
-- SQL Migration: Data RISMA (PRA, RISMA, Pengurus) — db_kanggotan2.data_risma
-- Jalankan di Supabase SQL Editor.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS db_kanggotan2;

CREATE OR REPLACE FUNCTION db_kanggotan2.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS db_kanggotan2.data_risma (
  id BIGSERIAL PRIMARY KEY,
  kategori TEXT NOT NULL CHECK (kategori IN ('pra', 'risma', 'pengurus')),
  nama TEXT NOT NULL,
  rt TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Composite indexes untuk filter kategori + sort nama dan filter kategori + RT
CREATE INDEX IF NOT EXISTS idx_data_risma_kategori_nama
  ON db_kanggotan2.data_risma (kategori, nama);
CREATE INDEX IF NOT EXISTS idx_data_risma_kategori_rt
  ON db_kanggotan2.data_risma (kategori, rt);

DROP TRIGGER IF EXISTS trg_data_risma_updated_at ON db_kanggotan2.data_risma;
CREATE TRIGGER trg_data_risma_updated_at
  BEFORE UPDATE ON db_kanggotan2.data_risma
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- Row Level Security (Internal pengurus/authenticated only)
-- ============================================================================
ALTER TABLE db_kanggotan2.data_risma ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read data_risma" ON db_kanggotan2.data_risma;
DROP POLICY IF EXISTS "auth insert data_risma" ON db_kanggotan2.data_risma;
DROP POLICY IF EXISTS "auth update data_risma" ON db_kanggotan2.data_risma;
DROP POLICY IF EXISTS "auth delete data_risma" ON db_kanggotan2.data_risma;

CREATE POLICY "auth read data_risma" ON db_kanggotan2.data_risma
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth insert data_risma" ON db_kanggotan2.data_risma
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth update data_risma" ON db_kanggotan2.data_risma
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth delete data_risma" ON db_kanggotan2.data_risma
  FOR DELETE TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

-- ============================================================================
-- Grants
-- ============================================================================
REVOKE ALL ON db_kanggotan2.data_risma FROM anon;
GRANT USAGE ON SCHEMA db_kanggotan2 TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.data_risma TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.data_risma_id_seq TO authenticated;
GRANT ALL ON db_kanggotan2.data_risma TO service_role;
