-- ============================================================================
-- PROJECT-SCOPED USER ROLES — db_kanggotan2.user_roles
-- Aman untuk Supabase multi-project (tidak mencampur user/role antar project).
-- Jalankan di SQL Editor db.arkane.my.id.
-- ============================================================================

CREATE TABLE IF NOT EXISTS db_kanggotan2.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'admin'
    CHECK (role IN ('superadmin', 'admin', 'panitia_haul', 'panitia_kegiatan', 'editor')),
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role ON db_kanggotan2.user_roles(role, is_active);

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON db_kanggotan2.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON db_kanggotan2.user_roles
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

ALTER TABLE db_kanggotan2.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user read own role" ON db_kanggotan2.user_roles;
CREATE POLICY "user read own role" ON db_kanggotan2.user_roles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Write hanya via service_role (API /api/admin/users) atau SQL Editor
REVOKE ALL ON db_kanggotan2.user_roles FROM anon, authenticated;
GRANT SELECT ON db_kanggotan2.user_roles TO authenticated;
GRANT ALL ON db_kanggotan2.user_roles TO service_role;

-- ============================================================================
-- DAFTARKAN SUPERADMIN PERTAMA (ganti email sesuai akun login kamu):
-- ============================================================================
-- INSERT INTO db_kanggotan2.user_roles (user_id, email, full_name, role, is_active)
-- SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', 'Superadmin'), 'superadmin', true
-- FROM auth.users
-- WHERE email = 'email-kamu@contoh.com'
-- ON CONFLICT (user_id) DO UPDATE SET role = 'superadmin', is_active = true;
