-- ============================================================================
-- Migrasi Modul Ramadhan (Opsi B — Berbasis Tahun Hijriah)
-- Schema: db_kanggotan2
-- Mencakup:
--   1. ramadhan_edisi   (info edisi per hijri_year, mis. 1447 H, 1448 H)
--   2. ramadhan_panitia (struktur panitia / PJ Ramadhan per hijri_year)
--   3. ramadhan_piket   (jadwal piket Ramadhan per hijri_year)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. TABEL EDISI RAMADHAN (db_kanggotan2.ramadhan_edisi)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.ramadhan_edisi (
  hijri_year SMALLINT PRIMARY KEY CHECK (hijri_year BETWEEN 1400 AND 1600),
  masehi_year SMALLINT,
  tema TEXT NOT NULL DEFAULT '',
  deskripsi TEXT,
  tanggal_mulai DATE,
  tanggal_selesai DATE,
  lokasi TEXT NOT NULL DEFAULT 'Masjid At-Ta''awun Kanggotan Lor',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_ramadhan_edisi_updated_at ON db_kanggotan2.ramadhan_edisi;
CREATE TRIGGER trg_ramadhan_edisi_updated_at
  BEFORE UPDATE ON db_kanggotan2.ramadhan_edisi
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- Seed awal edisi berjalan (idempotent)
INSERT INTO db_kanggotan2.ramadhan_edisi (hijri_year, masehi_year, tema, is_published)
VALUES (
  (EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::INTEGER - 579)::SMALLINT,
  EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::SMALLINT,
  'Semarak Ramadhan ' || (EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::INTEGER - 579)::TEXT || ' H',
  true
)
ON CONFLICT (hijri_year) DO NOTHING;


-- ============================================================================
-- 2. TABEL PANITIA RAMADHAN (db_kanggotan2.ramadhan_panitia)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.ramadhan_panitia (
  id BIGSERIAL PRIMARY KEY,
  hijri_year SMALLINT NOT NULL REFERENCES db_kanggotan2.ramadhan_edisi(hijri_year) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL,
  seksi TEXT NOT NULL DEFAULT '',
  kontak TEXT,
  catatan TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ramadhan_panitia_hijri_sort
  ON db_kanggotan2.ramadhan_panitia (hijri_year, sort_order ASC, id ASC);

DROP TRIGGER IF EXISTS trg_ramadhan_panitia_updated_at ON db_kanggotan2.ramadhan_panitia;
CREATE TRIGGER trg_ramadhan_panitia_updated_at
  BEFORE UPDATE ON db_kanggotan2.ramadhan_panitia
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();


-- ============================================================================
-- 3. TABEL PIKET RAMADHAN (db_kanggotan2.ramadhan_piket)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.ramadhan_piket (
  id BIGSERIAL PRIMARY KEY,
  hijri_year SMALLINT NOT NULL REFERENCES db_kanggotan2.ramadhan_edisi(hijri_year) ON DELETE CASCADE,
  hari_ke SMALLINT CHECK (hari_ke IS NULL OR (hari_ke BETWEEN 1 AND 30)),
  tanggal DATE,
  jenis_piket TEXT NOT NULL DEFAULT 'Piket Ramadhan',
  petugas TEXT NOT NULL,
  koordinator TEXT,
  kontak TEXT,
  waktu TEXT,
  catatan TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ramadhan_piket_hijri_order
  ON db_kanggotan2.ramadhan_piket (hijri_year, hari_ke ASC NULLS LAST, tanggal ASC NULLS LAST, sort_order ASC, id ASC);

DROP TRIGGER IF EXISTS trg_ramadhan_piket_updated_at ON db_kanggotan2.ramadhan_piket;
CREATE TRIGGER trg_ramadhan_piket_updated_at
  BEFORE UPDATE ON db_kanggotan2.ramadhan_piket
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();


-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) & GRANTS
-- ============================================================================
ALTER TABLE db_kanggotan2.ramadhan_edisi ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.ramadhan_panitia ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.ramadhan_piket ENABLE ROW LEVEL SECURITY;

-- ramadhan_edisi
DROP POLICY IF EXISTS "public read ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi;
DROP POLICY IF EXISTS "auth insert ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi;
DROP POLICY IF EXISTS "auth update ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi;
DROP POLICY IF EXISTS "auth delete ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi;

CREATE POLICY "public read ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi
  FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');

CREATE POLICY "auth insert ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth update ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth delete ramadhan_edisi" ON db_kanggotan2.ramadhan_edisi
  FOR DELETE TO authenticated USING (true);

-- ramadhan_panitia
DROP POLICY IF EXISTS "public read ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia;
DROP POLICY IF EXISTS "auth insert ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia;
DROP POLICY IF EXISTS "auth update ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia;
DROP POLICY IF EXISTS "auth delete ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia;

CREATE POLICY "public read ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia
  FOR SELECT USING (true);

CREATE POLICY "auth insert ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth update ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth delete ramadhan_panitia" ON db_kanggotan2.ramadhan_panitia
  FOR DELETE TO authenticated USING (true);

-- ramadhan_piket
DROP POLICY IF EXISTS "public read ramadhan_piket" ON db_kanggotan2.ramadhan_piket;
DROP POLICY IF EXISTS "auth insert ramadhan_piket" ON db_kanggotan2.ramadhan_piket;
DROP POLICY IF EXISTS "auth update ramadhan_piket" ON db_kanggotan2.ramadhan_piket;
DROP POLICY IF EXISTS "auth delete ramadhan_piket" ON db_kanggotan2.ramadhan_piket;

CREATE POLICY "public read ramadhan_piket" ON db_kanggotan2.ramadhan_piket
  FOR SELECT USING (true);

CREATE POLICY "auth insert ramadhan_piket" ON db_kanggotan2.ramadhan_piket
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth update ramadhan_piket" ON db_kanggotan2.ramadhan_piket
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth delete ramadhan_piket" ON db_kanggotan2.ramadhan_piket
  FOR DELETE TO authenticated USING (true);

-- Grants
GRANT SELECT ON db_kanggotan2.ramadhan_edisi TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.ramadhan_edisi TO authenticated;
GRANT ALL ON db_kanggotan2.ramadhan_edisi TO service_role;

GRANT SELECT ON db_kanggotan2.ramadhan_panitia TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.ramadhan_panitia TO authenticated;
GRANT ALL ON db_kanggotan2.ramadhan_panitia TO service_role;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.ramadhan_panitia_id_seq TO authenticated, service_role;

GRANT SELECT ON db_kanggotan2.ramadhan_piket TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.ramadhan_piket TO authenticated;
GRANT ALL ON db_kanggotan2.ramadhan_piket TO service_role;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.ramadhan_piket_id_seq TO authenticated, service_role;

COMMIT;
