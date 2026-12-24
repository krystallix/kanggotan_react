-- ============================================================================
-- SQL Migration: Dokumen RISMA (Undangan, Surat Izin, Pawartos)
-- Tabel: db_kanggotan2.dokumen_risma
-- Menyimpan HANYA data mentah (raw structured fields di kolom payload JSONB),
-- bukan file hasil export (PDF/DOCX/gambar).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS db_kanggotan2;

CREATE OR REPLACE FUNCTION db_kanggotan2.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS db_kanggotan2.dokumen_risma (
  id BIGSERIAL PRIMARY KEY,
  jenis TEXT NOT NULL CHECK (jenis IN ('undangan', 'surat_izin', 'pawartos')),
  nomor_surat TEXT NOT NULL DEFAULT '',
  judul TEXT NOT NULL,
  tanggal_surat DATE NOT NULL DEFAULT CURRENT_DATE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  verify_token TEXT UNIQUE,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Upgrade idempotent untuk kolom verifikasi tanda tangan elektronik
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'dokumen_risma'
      AND column_name = 'verify_token'
  ) THEN
    ALTER TABLE db_kanggotan2.dokumen_risma ADD COLUMN verify_token TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'dokumen_risma'
      AND column_name = 'signed_at'
  ) THEN
    ALTER TABLE db_kanggotan2.dokumen_risma
      ADD COLUMN signed_at TIMESTAMPTZ NOT NULL DEFAULT now();
  END IF;

  UPDATE db_kanggotan2.dokumen_risma
  SET verify_token = 'KGT-' || UPPER(SUBSTRING(MD5(id::text || '-' || created_at::text || '-' || random()::text) FROM 1 FOR 8))
  WHERE verify_token IS NULL OR verify_token = '';

  CREATE UNIQUE INDEX IF NOT EXISTS idx_dokumen_risma_verify_token
    ON db_kanggotan2.dokumen_risma (verify_token);
END $$;

CREATE INDEX IF NOT EXISTS idx_dokumen_risma_jenis_tanggal
  ON db_kanggotan2.dokumen_risma (jenis, tanggal_surat DESC, id DESC);

DROP TRIGGER IF EXISTS trg_dokumen_risma_updated_at ON db_kanggotan2.dokumen_risma;
CREATE TRIGGER trg_dokumen_risma_updated_at
  BEFORE UPDATE ON db_kanggotan2.dokumen_risma
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- Row Level Security (Internal pengurus/authenticated only)
-- ============================================================================
ALTER TABLE db_kanggotan2.dokumen_risma ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read dokumen_risma" ON db_kanggotan2.dokumen_risma;
DROP POLICY IF EXISTS "auth insert dokumen_risma" ON db_kanggotan2.dokumen_risma;
DROP POLICY IF EXISTS "auth update dokumen_risma" ON db_kanggotan2.dokumen_risma;
DROP POLICY IF EXISTS "auth delete dokumen_risma" ON db_kanggotan2.dokumen_risma;

CREATE POLICY "auth read dokumen_risma" ON db_kanggotan2.dokumen_risma
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth insert dokumen_risma" ON db_kanggotan2.dokumen_risma
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth update dokumen_risma" ON db_kanggotan2.dokumen_risma
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth delete dokumen_risma" ON db_kanggotan2.dokumen_risma
  FOR DELETE TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

-- ============================================================================
-- Grants
-- ============================================================================
REVOKE ALL ON db_kanggotan2.dokumen_risma FROM anon;
GRANT USAGE ON SCHEMA db_kanggotan2 TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.dokumen_risma TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.dokumen_risma_id_seq TO authenticated;
GRANT ALL ON db_kanggotan2.dokumen_risma TO service_role;

-- ============================================================================
-- TANDA TANGAN GLOBAL (db_kanggotan2.dokumen_ttd)
-- Dikelola dari Dashboard -> Manage -> Settings agar tidak hardcode.
-- ============================================================================

CREATE TABLE IF NOT EXISTS db_kanggotan2.dokumen_ttd (
  id BIGSERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL DEFAULT 'Sekretaris',
  image_url TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_dokumen_ttd_updated_at ON db_kanggotan2.dokumen_ttd;
CREATE TRIGGER trg_dokumen_ttd_updated_at
  BEFORE UPDATE ON db_kanggotan2.dokumen_ttd
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

ALTER TABLE db_kanggotan2.dokumen_ttd ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read dokumen_ttd" ON db_kanggotan2.dokumen_ttd;
DROP POLICY IF EXISTS "auth insert dokumen_ttd" ON db_kanggotan2.dokumen_ttd;
DROP POLICY IF EXISTS "auth update dokumen_ttd" ON db_kanggotan2.dokumen_ttd;
DROP POLICY IF EXISTS "auth delete dokumen_ttd" ON db_kanggotan2.dokumen_ttd;

CREATE POLICY "auth read dokumen_ttd" ON db_kanggotan2.dokumen_ttd
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth insert dokumen_ttd" ON db_kanggotan2.dokumen_ttd
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth update dokumen_ttd" ON db_kanggotan2.dokumen_ttd
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth delete dokumen_ttd" ON db_kanggotan2.dokumen_ttd
  FOR DELETE TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

REVOKE ALL ON db_kanggotan2.dokumen_ttd FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.dokumen_ttd TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.dokumen_ttd_id_seq TO authenticated;
GRANT ALL ON db_kanggotan2.dokumen_ttd TO service_role;

-- Seed default tanda tangan Annisa Eka (idempotent)
INSERT INTO db_kanggotan2.dokumen_ttd (nama, jabatan, image_url, is_default)
SELECT
  'Annisa Eka',
  'Sekretaris',
  'https://db.arkane.my.id/storage/v1/object/public/sponsors/ttd/ttd-annisa-eka.png',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM db_kanggotan2.dokumen_ttd WHERE nama = 'Annisa Eka'
);
