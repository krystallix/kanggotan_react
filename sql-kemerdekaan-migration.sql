-- ============================================================================
-- Migrasi Modul Semarak Kemerdekaan (Opsi B — Pisah dari Kegiatan Umum)
-- Schema: db_kanggotan2
-- Mencakup:
--   1. kemerdekaan_edisi (periode tahunan Semarak Kemerdekaan)
--   2. kemerdekaan_pj (struktur PJ / Panitia per tahun)
--   3. lomba -> tambah kolom year (FK ke kemerdekaan_edisi), kategori_peserta,
--      lokasi, dan jadikan kegiatan_id opsional (tanpa hapus data lama)
--   4. sponsor -> tambah kolom program ('kemerdekaan' | 'ramadhan' | 'umum')
--      dan jadikan kategori_id opsional agar berdiri sendiri
--   5. pertandingan -> tetap utuh merujuk ke lomba(id)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. TABEL EDISI TAHUNAN SEMARAK KEMERDEKAAN (db_kanggotan2.kemerdekaan_edisi)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.kemerdekaan_edisi (
  year SMALLINT PRIMARY KEY CHECK (year BETWEEN 2018 AND 2100),
  tema TEXT NOT NULL DEFAULT '',
  deskripsi TEXT,
  tanggal_mulai DATE,
  tanggal_selesai DATE,
  lokasi TEXT NOT NULL DEFAULT 'Kanggotan Lor',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_kemerdekaan_edisi_updated_at ON db_kanggotan2.kemerdekaan_edisi;
CREATE TRIGGER trg_kemerdekaan_edisi_updated_at
  BEFORE UPDATE ON db_kanggotan2.kemerdekaan_edisi
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- Backfill edisi dari data kegiatan/lomba/sponsor yang sudah ada
INSERT INTO db_kanggotan2.kemerdekaan_edisi (year, tema, is_published)
SELECT DISTINCT
  src.year::SMALLINT,
  'Semarak Kemerdekaan ' || src.year::TEXT,
  true
FROM (
  SELECT k.year
  FROM db_kanggotan2.lomba l
  JOIN db_kanggotan2.kegiatan k ON k.id = l.kegiatan_id
  UNION
  SELECT s.year::INTEGER
  FROM db_kanggotan2.sponsor s
  UNION
  SELECT EXTRACT(YEAR FROM now())::INTEGER AS year
) src
WHERE src.year BETWEEN 2018 AND 2100
ON CONFLICT (year) DO NOTHING;


-- ============================================================================
-- 2. TABEL PJ / PANITIA SEMARAK KEMERDEKAAN (db_kanggotan2.kemerdekaan_pj)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.kemerdekaan_pj (
  id BIGSERIAL PRIMARY KEY,
  year SMALLINT NOT NULL REFERENCES db_kanggotan2.kemerdekaan_edisi(year) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL,
  seksi TEXT NOT NULL DEFAULT '',
  kontak TEXT,
  catatan TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kemerdekaan_pj_year_sort
  ON db_kanggotan2.kemerdekaan_pj (year, sort_order ASC, id ASC);

DROP TRIGGER IF EXISTS trg_kemerdekaan_pj_updated_at ON db_kanggotan2.kemerdekaan_pj;
CREATE TRIGGER trg_kemerdekaan_pj_updated_at
  BEFORE UPDATE ON db_kanggotan2.kemerdekaan_pj
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();


-- ============================================================================
-- 3. EVOLUSI TABEL db_kanggotan2.lomba -> terikat langsung ke kemerdekaan_edisi(year)
--    (Data lomba & pertandingan eksisting tetap 100% aman)
-- ============================================================================
ALTER TABLE db_kanggotan2.lomba
  ADD COLUMN IF NOT EXISTS year SMALLINT;

ALTER TABLE db_kanggotan2.lomba
  ADD COLUMN IF NOT EXISTS kategori_peserta TEXT NOT NULL DEFAULT '';

ALTER TABLE db_kanggotan2.lomba
  ADD COLUMN IF NOT EXISTS lokasi TEXT;

-- Backfill lomba.year dari relasi kegiatan lama
UPDATE db_kanggotan2.lomba l
SET year = k.year::SMALLINT
FROM db_kanggotan2.kegiatan k
WHERE l.kegiatan_id = k.id
  AND l.year IS NULL;

-- Fallback jika ada baris lomba tanpa kegiatan
UPDATE db_kanggotan2.lomba
SET year = EXTRACT(YEAR FROM COALESCE(tanggal::TIMESTAMPTZ, created_at))::SMALLINT
WHERE year IS NULL;

-- Pastikan semua tahun di lomba sudah tercatat di kemerdekaan_edisi sebelum pasang FK
INSERT INTO db_kanggotan2.kemerdekaan_edisi (year, tema, is_published)
SELECT DISTINCT l.year, 'Semarak Kemerdekaan ' || l.year::TEXT, true
FROM db_kanggotan2.lomba l
WHERE l.year IS NOT NULL
ON CONFLICT (year) DO NOTHING;

ALTER TABLE db_kanggotan2.lomba
  ALTER COLUMN year SET NOT NULL;

-- Jadikan kegiatan_id opsional agar lomba baru langsung cukup isi year
ALTER TABLE db_kanggotan2.lomba
  ALTER COLUMN kegiatan_id DROP NOT NULL;

ALTER TABLE db_kanggotan2.lomba
  DROP CONSTRAINT IF EXISTS lomba_year_fkey;

ALTER TABLE db_kanggotan2.lomba
  ADD CONSTRAINT lomba_year_fkey
  FOREIGN KEY (year) REFERENCES db_kanggotan2.kemerdekaan_edisi(year) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_lomba_year_sort
  ON db_kanggotan2.lomba (year, sort_order ASC, id ASC);


-- ============================================================================
-- 4. EVOLUSI TABEL db_kanggotan2.sponsor -> dukung program mandiri ('kemerdekaan', dll)
-- ============================================================================
ALTER TABLE db_kanggotan2.sponsor
  ADD COLUMN IF NOT EXISTS program TEXT NOT NULL DEFAULT 'kemerdekaan';

-- Backfill program berdasarkan nama kategori lama
UPDATE db_kanggotan2.sponsor s
SET program = CASE
  WHEN kk.name ILIKE '%ramadhan%' OR kk.name ILIKE '%ramadan%' THEN 'ramadhan'
  WHEN kk.name ILIKE '%kemerdekaan%' OR kk.name ILIKE '%agustus%' OR kk.name ILIKE '%17%' THEN 'kemerdekaan'
  ELSE 'umum'
END
FROM db_kanggotan2.kegiatan_kategori kk
WHERE s.kategori_id = kk.id;

-- Jadikan kategori_id opsional agar sponsor Kemerdekaan tidak wajib terikat kegiatan_kategori
ALTER TABLE db_kanggotan2.sponsor
  ALTER COLUMN kategori_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_sponsor_program_year
  ON db_kanggotan2.sponsor (program, year);


-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) & GRANTS
-- ============================================================================
ALTER TABLE db_kanggotan2.kemerdekaan_edisi ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.kemerdekaan_pj ENABLE ROW LEVEL SECURITY;

-- kemerdekaan_edisi
DROP POLICY IF EXISTS "public read kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi;
DROP POLICY IF EXISTS "auth insert kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi;
DROP POLICY IF EXISTS "auth update kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi;
DROP POLICY IF EXISTS "auth delete kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi;

CREATE POLICY "public read kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi
  FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');

CREATE POLICY "auth insert kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth update kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth delete kemerdekaan_edisi" ON db_kanggotan2.kemerdekaan_edisi
  FOR DELETE TO authenticated USING (true);

-- kemerdekaan_pj
DROP POLICY IF EXISTS "public read kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj;
DROP POLICY IF EXISTS "auth insert kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj;
DROP POLICY IF EXISTS "auth update kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj;
DROP POLICY IF EXISTS "auth delete kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj;

CREATE POLICY "public read kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj
  FOR SELECT USING (true);

CREATE POLICY "auth insert kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth update kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "auth delete kemerdekaan_pj" ON db_kanggotan2.kemerdekaan_pj
  FOR DELETE TO authenticated USING (true);

-- Grants
GRANT SELECT ON db_kanggotan2.kemerdekaan_edisi TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.kemerdekaan_edisi TO authenticated;
GRANT ALL ON db_kanggotan2.kemerdekaan_edisi TO service_role;

GRANT SELECT ON db_kanggotan2.kemerdekaan_pj TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.kemerdekaan_pj TO authenticated;
GRANT ALL ON db_kanggotan2.kemerdekaan_pj TO service_role;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.kemerdekaan_pj_id_seq TO authenticated, service_role;

COMMIT;
