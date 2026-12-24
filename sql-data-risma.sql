-- ============================================================================
-- SQL Migration: Data RISMA — db_kanggotan2.data_risma
-- Menggunakan array `roles TEXT[]` (contoh: ARRAY['risma', 'pengurus'], ARRAY['risma'], ARRAY['pra'])
-- serta kolom `jabatan TEXT` (opsional, mis. Ketua, Sekretaris, Sie Humas).
-- Aturan:
--   - Pengurus selalu memiliki role 'risma'.
--   - PRA terpisah dari 'risma' dan 'pengurus'.
-- Aman dijalankan untuk instalasi baru maupun upgrade dari skema sebelumnya.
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
  nama TEXT NOT NULL,
  rt TEXT NOT NULL DEFAULT '',
  roles TEXT[] NOT NULL DEFAULT ARRAY['risma']::TEXT[],
  jabatan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_data_risma_roles_nonempty
    CHECK (cardinality(roles) > 0),
  CONSTRAINT chk_data_risma_pengurus_has_risma
    CHECK (NOT ('pengurus' = ANY(roles)) OR ('risma' = ANY(roles))),
  CONSTRAINT chk_data_risma_pra_separate
    CHECK (NOT ('pra' = ANY(roles)) OR NOT ('risma' = ANY(roles) OR 'pengurus' = ANY(roles)))
);

-- Upgrade idempotent jika tabel lama masih memakai kolom kategori / is_pengurus / role
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'data_risma'
      AND column_name = 'roles'
  ) THEN
    ALTER TABLE db_kanggotan2.data_risma
      ADD COLUMN roles TEXT[] NOT NULL DEFAULT ARRAY['risma']::TEXT[];
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'data_risma'
      AND column_name = 'jabatan'
  ) THEN
    ALTER TABLE db_kanggotan2.data_risma
      ADD COLUMN jabatan TEXT NOT NULL DEFAULT '';
  END IF;

  -- Migrasi data dari kolom lama jika ada
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'data_risma'
      AND column_name = 'kategori'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'db_kanggotan2'
        AND table_name = 'data_risma'
        AND column_name = 'is_pengurus'
    ) THEN
      UPDATE db_kanggotan2.data_risma
      SET roles = CASE
        WHEN kategori = 'pra' THEN ARRAY['pra']::TEXT[]
        WHEN kategori = 'pengurus' OR is_pengurus = true THEN ARRAY['risma', 'pengurus']::TEXT[]
        ELSE ARRAY['risma']::TEXT[]
      END;
    ELSE
      UPDATE db_kanggotan2.data_risma
      SET roles = CASE
        WHEN kategori = 'pra' THEN ARRAY['pra']::TEXT[]
        WHEN kategori = 'pengurus' THEN ARRAY['risma', 'pengurus']::TEXT[]
        ELSE ARRAY['risma']::TEXT[]
      END;
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'db_kanggotan2'
      AND table_name = 'data_risma'
      AND column_name = 'role'
  ) THEN
    UPDATE db_kanggotan2.data_risma
    SET jabatan = COALESCE(NULLIF(jabatan, ''), role, '')
    WHERE jabatan = '';
  END IF;

  ALTER TABLE db_kanggotan2.data_risma
    DROP CONSTRAINT IF EXISTS data_risma_kategori_check,
    DROP CONSTRAINT IF EXISTS chk_data_risma_pengurus_only_risma,
    DROP COLUMN IF EXISTS kategori,
    DROP COLUMN IF EXISTS is_pengurus,
    DROP COLUMN IF EXISTS role;

  ALTER TABLE db_kanggotan2.data_risma
    DROP CONSTRAINT IF EXISTS chk_data_risma_roles_nonempty,
    DROP CONSTRAINT IF EXISTS chk_data_risma_pengurus_has_risma,
    DROP CONSTRAINT IF EXISTS chk_data_risma_pra_separate;

  ALTER TABLE db_kanggotan2.data_risma
    ADD CONSTRAINT chk_data_risma_roles_nonempty
      CHECK (cardinality(roles) > 0),
    ADD CONSTRAINT chk_data_risma_pengurus_has_risma
      CHECK (NOT ('pengurus' = ANY(roles)) OR ('risma' = ANY(roles))),
    ADD CONSTRAINT chk_data_risma_pra_separate
      CHECK (NOT ('pra' = ANY(roles)) OR NOT ('risma' = ANY(roles) OR 'pengurus' = ANY(roles)));
END $$;

-- Indexes
DROP INDEX IF EXISTS db_kanggotan2.idx_data_risma_kategori_nama;
DROP INDEX IF EXISTS db_kanggotan2.idx_data_risma_kategori_rt;
DROP INDEX IF EXISTS db_kanggotan2.idx_data_risma_pengurus;

CREATE INDEX IF NOT EXISTS idx_data_risma_roles_gin
  ON db_kanggotan2.data_risma USING GIN (roles);
CREATE INDEX IF NOT EXISTS idx_data_risma_nama
  ON db_kanggotan2.data_risma (nama);
CREATE INDEX IF NOT EXISTS idx_data_risma_rt
  ON db_kanggotan2.data_risma (rt);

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
