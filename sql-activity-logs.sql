-- ============================================================================
-- Audit / Activity Logs (Anti-Bengkak: Retensi 90 Hari & Maks 5.000 Baris)
-- Schema: db_kanggotan2
-- Jalankan di Supabase SQL Editor.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS db_kanggotan2.activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID,
  actor_name TEXT NOT NULL DEFAULT 'System',
  actor_email TEXT,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  target_label TEXT NOT NULL DEFAULT '',
  changes JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
  ON db_kanggotan2.activity_logs (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_module_created
  ON db_kanggotan2.activity_logs (module, created_at DESC, id DESC);

-- Fungsi pembersihan otomatis: hapus log > 90 hari DAN pertahankan maks 5.000 baris terbaru
CREATE OR REPLACE FUNCTION public.prune_activity_logs(
  p_max_days INTEGER DEFAULT 90,
  p_max_rows INTEGER DEFAULT 5000
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_deleted_age INTEGER := 0;
  v_deleted_cap INTEGER := 0;
  v_cutoff_id BIGINT;
BEGIN
  -- 1. Hapus log lebih tua dari p_max_days hari
  DELETE FROM db_kanggotan2.activity_logs
  WHERE created_at < now() - make_interval(days => GREATEST(1, p_max_days));
  GET DIAGNOSTICS v_deleted_age = ROW_COUNT;

  -- 2. Hapus kelebihan di luar p_max_rows baris terbaru
  SELECT id
  INTO v_cutoff_id
  FROM db_kanggotan2.activity_logs
  ORDER BY id DESC
  OFFSET GREATEST(100, p_max_rows)
  LIMIT 1;

  IF v_cutoff_id IS NOT NULL THEN
    DELETE FROM db_kanggotan2.activity_logs
    WHERE id <= v_cutoff_id;
    GET DIAGNOSTICS v_deleted_cap = ROW_COUNT;
  END IF;

  RETURN COALESCE(v_deleted_age, 0) + COALESCE(v_deleted_cap, 0);
END;
$$;

-- Trigger ringan: jalankan auto-prune otomatis setiap 50 insert (zero overhead di 49/50 insert)
CREATE OR REPLACE FUNCTION db_kanggotan2.trg_auto_prune_activity_logs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (NEW.id % 50) = 0 THEN
    PERFORM public.prune_activity_logs(90, 5000);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_logs_auto_prune ON db_kanggotan2.activity_logs;
CREATE TRIGGER trg_activity_logs_auto_prune
  AFTER INSERT ON db_kanggotan2.activity_logs
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.trg_auto_prune_activity_logs();

-- RLS: hanya pengurus aktif (user_roles) yang bisa membaca & menulis log
ALTER TABLE db_kanggotan2.activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pengurus read activity_logs" ON db_kanggotan2.activity_logs;
DROP POLICY IF EXISTS "pengurus insert activity_logs" ON db_kanggotan2.activity_logs;

CREATE POLICY "pengurus read activity_logs" ON db_kanggotan2.activity_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM db_kanggotan2.user_roles ur
      WHERE ur.user_id = (select auth.uid())
        AND ur.is_active = true
    )
  );

CREATE POLICY "pengurus insert activity_logs" ON db_kanggotan2.activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM db_kanggotan2.user_roles ur
      WHERE ur.user_id = (select auth.uid())
        AND ur.is_active = true
    )
  );

-- Grants
REVOKE ALL ON db_kanggotan2.activity_logs FROM anon;
GRANT SELECT, INSERT ON db_kanggotan2.activity_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.activity_logs_id_seq TO authenticated, service_role;
GRANT ALL ON db_kanggotan2.activity_logs TO service_role;

REVOKE ALL ON FUNCTION public.prune_activity_logs(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_activity_logs(INTEGER, INTEGER) TO service_role;

COMMIT;
