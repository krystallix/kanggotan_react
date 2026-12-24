-- ============================================================================
-- FULL SUPABASE DATABASE MIGRATION & SEED — RISMA KANGGOTAN LOR (db_kanggotan2)
-- ============================================================================
-- File ini adalah 1 skrip SQL utuh untuk migrasi ke project Supabase baru.
-- Mencakup:
--   1. Schema db_kanggotan2 + helper trigger updated_at
--   2. Seluruh 11 tabel:
--      - senders, arwahs (Haul Massal)
--      - kegiatan_kategori, kegiatan, lomba, pertandingan, sponsor
--      - organisasi_profil, pengurus, artikel, galeri
--   3. Seluruh 5 RPC functions (Haul Massal)
--   4. Row Level Security (RLS) Policies & Grants
--   5. Storage Bucket "sponsors" + Storage Policies
--   6. Seed awal idempotent (Organisasi, Pengurus, Semarak Kemerdekaan 2026 & Voli)
--      * Catatan: artikel & galeri sengaja tidak di-seed (tanpa data dummy).
--
-- PENTING SETELAH MENJALANKAN SQL INI:
--   Buka Supabase Dashboard -> Project Settings -> Data API -> Exposed schemas
--   Tambahkan "db_kanggotan2" ke daftar Exposed schemas (selain "public").
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS db_kanggotan2;

-- Helper function tunggal untuk otomatis update kolom updated_at
CREATE OR REPLACE FUNCTION db_kanggotan2.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. TABEL HAUL MASSAL (senders & arwahs)
-- ============================================================================

CREATE TABLE IF NOT EXISTS db_kanggotan2.senders (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_senders_created_at ON db_kanggotan2.senders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_senders_name ON db_kanggotan2.senders(name);

DROP TRIGGER IF EXISTS trg_senders_updated_at ON db_kanggotan2.senders;
CREATE TRIGGER trg_senders_updated_at
  BEFORE UPDATE ON db_kanggotan2.senders
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.arwahs (
  id BIGSERIAL PRIMARY KEY,
  sender_id BIGINT NOT NULL REFERENCES db_kanggotan2.senders(id) ON DELETE CASCADE,
  arwah_name TEXT NOT NULL,
  arwah_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_arwahs_sender_id ON db_kanggotan2.arwahs(sender_id);
CREATE INDEX IF NOT EXISTS idx_arwahs_created_at ON db_kanggotan2.arwahs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_arwahs_name ON db_kanggotan2.arwahs(arwah_name);

DROP TRIGGER IF EXISTS trg_arwahs_updated_at ON db_kanggotan2.arwahs;
CREATE TRIGGER trg_arwahs_updated_at
  BEFORE UPDATE ON db_kanggotan2.arwahs
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- 2. TABEL KEGIATAN, LOMBA, PERTANDINGAN & SPONSOR
-- ============================================================================

CREATE TABLE IF NOT EXISTS db_kanggotan2.kegiatan_kategori (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'CalendarDays',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_kegiatan_kategori_updated_at ON db_kanggotan2.kegiatan_kategori;
CREATE TRIGGER trg_kegiatan_kategori_updated_at
  BEFORE UPDATE ON db_kanggotan2.kegiatan_kategori
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.kegiatan (
  id BIGSERIAL PRIMARY KEY,
  kategori_id BIGINT NOT NULL REFERENCES db_kanggotan2.kegiatan_kategori(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  year INTEGER NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kegiatan_year ON db_kanggotan2.kegiatan(year);
CREATE INDEX IF NOT EXISTS idx_kegiatan_kategori ON db_kanggotan2.kegiatan(kategori_id);
CREATE INDEX IF NOT EXISTS idx_kegiatan_date ON db_kanggotan2.kegiatan(date);

DROP TRIGGER IF EXISTS trg_kegiatan_updated_at ON db_kanggotan2.kegiatan;
CREATE TRIGGER trg_kegiatan_updated_at
  BEFORE UPDATE ON db_kanggotan2.kegiatan
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.lomba (
  id BIGSERIAL PRIMARY KEY,
  kegiatan_id BIGINT NOT NULL REFERENCES db_kanggotan2.kegiatan(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  deskripsi TEXT,
  tanggal DATE,
  jam TIME,
  pic_nama TEXT NOT NULL DEFAULT '',
  pic_kontak TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  has_pertandingan BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lomba_kegiatan ON db_kanggotan2.lomba(kegiatan_id);

DROP TRIGGER IF EXISTS trg_lomba_updated_at ON db_kanggotan2.lomba;
CREATE TRIGGER trg_lomba_updated_at
  BEFORE UPDATE ON db_kanggotan2.lomba
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.pertandingan (
  id BIGSERIAL PRIMARY KEY,
  lomba_id BIGINT NOT NULL REFERENCES db_kanggotan2.lomba(id) ON DELETE CASCADE,
  tim_a TEXT NOT NULL,
  tim_b TEXT NOT NULL,
  babak TEXT NOT NULL DEFAULT 'Penyisihan',
  tanggal DATE,
  jam TIME,
  lokasi TEXT,
  skor_a INTEGER,
  skor_b INTEGER,
  status TEXT NOT NULL DEFAULT 'terjadwal' CHECK (status IN ('terjadwal', 'berlangsung', 'selesai')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pertandingan_lomba ON db_kanggotan2.pertandingan(lomba_id);

DROP TRIGGER IF EXISTS trg_pertandingan_updated_at ON db_kanggotan2.pertandingan;
CREATE TRIGGER trg_pertandingan_updated_at
  BEFORE UPDATE ON db_kanggotan2.pertandingan
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.sponsor (
  id BIGSERIAL PRIMARY KEY,
  year SMALLINT NOT NULL,
  kategori_id BIGINT NOT NULL REFERENCES db_kanggotan2.kegiatan_kategori(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  logo_url TEXT,
  phone TEXT,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  deskripsi TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sponsor_year_kategori ON db_kanggotan2.sponsor(year, kategori_id);

DROP TRIGGER IF EXISTS trg_sponsor_updated_at ON db_kanggotan2.sponsor;
CREATE TRIGGER trg_sponsor_updated_at
  BEFORE UPDATE ON db_kanggotan2.sponsor
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- 3. TABEL ORGANISASI, PENGURUS, ARTIKEL & GALERI
-- ============================================================================

CREATE TABLE IF NOT EXISTS db_kanggotan2.organisasi_profil (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nama_organisasi TEXT NOT NULL DEFAULT 'RISMA Kanggotan Lor',
  sub_nama TEXT NOT NULL DEFAULT 'Remaja Masjid At-Ta''awun',
  naungan TEXT NOT NULL DEFAULT 'Takmir Masjid At-Ta''awun',
  fokus_kegiatan TEXT NOT NULL DEFAULT 'Pembinaan ibadah, sosial & kepemudaan',
  wilayah TEXT NOT NULL DEFAULT 'Kanggotan Lor, Pleret, Bantul, DIY',
  alamat_lengkap TEXT NOT NULL DEFAULT 'Masjid At-Ta''awun, Kanggotan Lor, Pleret, Bantul, Yogyakarta',
  hero_judul TEXT NOT NULL DEFAULT 'Membangun generasi muda yang berakhlak & bermanfaat',
  hero_deskripsi TEXT NOT NULL DEFAULT 'Website resmi RISMA Kanggotan Lor. Wadah pembinaan keagamaan, penggerak kegiatan kemasjidan, dan kolaborasi sosial kepemudaan bersama warga Kanggotan Lor, Yogyakarta.',
  tentang_judul TEXT NOT NULL DEFAULT 'Mengabdi untuk masjid & masyarakat Kanggotan Lor',
  tentang_deskripsi TEXT NOT NULL DEFAULT 'Didirikan untuk menopang seluruh kegiatan keagamaan di lingkungan Kanggotan Lor, RISMA bergerak di bawah bimbingan Takmir Masjid At-Ta''awun dalam pembinaan ibadah, literasi keagamaan, dan kolaborasi sosial bersama warga.',
  visi TEXT NOT NULL DEFAULT 'Mewujudkan generasi muda yang beriman, berilmu, dan berdaya guna bagi masjid dan masyarakat sekitar.',
  misi JSONB NOT NULL DEFAULT '["Pembinaan ibadah dan akhlak remaja masjid.", "Penguatan literasi keagamaan dan keterampilan sosial.", "Kolaborasi kegiatan sosial dengan warga Kanggotan Lor."]'::jsonb,
  peran_bidang JSONB NOT NULL DEFAULT '[{"judul": "Pendukung kegiatan masjid", "deskripsi": "Mendukung pelaksanaan kegiatan masjid seperti persiapan dan pelayanan pengajian, pengaturan perlengkapan, dan koordinasi teknis bersama Takmir."}, {"judul": "Sosial masyarakat & kepemudaan", "deskripsi": "Bakti lingkungan, sinoman, turnamen olahraga warga, serta kolaborasi kepemudaan untuk memperkuat solidaritas masyarakat Kanggotan Lor."}]'::jsonb,
  whatsapp_number TEXT NOT NULL DEFAULT '6281247759998',
  whatsapp_display TEXT NOT NULL DEFAULT '0812-4775-9998',
  instagram_handle TEXT NOT NULL DEFAULT '@rismakanggotanlor',
  instagram_url TEXT NOT NULL DEFAULT 'https://instagram.com/rismakanggotanlor',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_organisasi_profil_updated_at ON db_kanggotan2.organisasi_profil;
CREATE TRIGGER trg_organisasi_profil_updated_at
  BEFORE UPDATE ON db_kanggotan2.organisasi_profil
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.pengurus (
  id BIGSERIAL PRIMARY KEY,
  nama TEXT NOT NULL,
  jabatan TEXT NOT NULL,
  divisi TEXT NOT NULL DEFAULT 'Pengurus Inti',
  periode TEXT,
  kontak TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pengurus_sort ON db_kanggotan2.pengurus(sort_order, id);

DROP TRIGGER IF EXISTS trg_pengurus_updated_at ON db_kanggotan2.pengurus;
CREATE TRIGGER trg_pengurus_updated_at
  BEFORE UPDATE ON db_kanggotan2.pengurus
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.artikel (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  judul TEXT NOT NULL,
  ringkasan TEXT,
  konten TEXT NOT NULL,
  cover_url TEXT,
  penulis TEXT NOT NULL DEFAULT 'Pengurus RISMA',
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_artikel_published ON db_kanggotan2.artikel(is_published, published_at DESC);

DROP TRIGGER IF EXISTS trg_artikel_updated_at ON db_kanggotan2.artikel;
CREATE TRIGGER trg_artikel_updated_at
  BEFORE UPDATE ON db_kanggotan2.artikel
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

CREATE TABLE IF NOT EXISTS db_kanggotan2.galeri (
  id BIGSERIAL PRIMARY KEY,
  judul TEXT NOT NULL,
  deskripsi TEXT,
  image_url TEXT NOT NULL,
  kategori TEXT,
  tanggal DATE,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_galeri_published ON db_kanggotan2.galeri(is_published, tanggal DESC, id DESC);

DROP TRIGGER IF EXISTS trg_galeri_updated_at ON db_kanggotan2.galeri;
CREATE TRIGGER trg_galeri_updated_at
  BEFORE UPDATE ON db_kanggotan2.galeri
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- 4. RPC FUNCTIONS (Schema public — dipanggil via supabase.rpc(...))
-- ============================================================================

-- 4.1 Ambil daftar pengirim + arwah dengan pagination & search
CREATE OR REPLACE FUNCTION public.get_senders_with_arwahs(
  target_year INTEGER,
  page_limit INTEGER DEFAULT 50,
  page_offset INTEGER DEFAULT 0,
  search_term TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_search TEXT := TRIM(COALESCE(search_term, ''));
  v_total INTEGER;
  v_data JSONB;
BEGIN
  WITH filtered_senders AS (
    SELECT s.id, s.name, s.address, s.created_at
    FROM db_kanggotan2.senders s
    WHERE s.created_at >= make_timestamptz(target_year, 1, 1, 0, 0, 0, 'UTC')
      AND s.created_at <  make_timestamptz(target_year + 1, 1, 1, 0, 0, 0, 'UTC')
      AND (
        v_search = ''
        OR s.name ILIKE '%' || v_search || '%'
        OR s.address ILIKE '%' || v_search || '%'
        OR s.id::text = v_search
        OR EXISTS (
          SELECT 1
          FROM db_kanggotan2.arwahs a
          WHERE a.sender_id = s.id
            AND (
              a.arwah_name ILIKE '%' || v_search || '%'
              OR a.arwah_address ILIKE '%' || v_search || '%'
              OR a.id::text = v_search
            )
        )
      )
  ),
  counted AS (
    SELECT COUNT(*)::INTEGER AS total FROM filtered_senders
  ),
  paged AS (
    SELECT *
    FROM filtered_senders
    ORDER BY created_at DESC, id DESC
    LIMIT page_limit
    OFFSET page_offset
  )
  SELECT
    (SELECT total FROM counted),
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'sender', p.name,
            'address', p.address,
            'arwahs', COALESCE(
              (
                SELECT jsonb_agg(
                  jsonb_build_object(
                    'id', a.id,
                    'name', a.arwah_name,
                    'address', a.arwah_address
                  )
                  ORDER BY a.id ASC
                )
                FROM db_kanggotan2.arwahs a
                WHERE a.sender_id = p.id
              ),
              '[]'::jsonb
            )
          )
          ORDER BY p.created_at DESC, p.id DESC
        )
        FROM paged p
      ),
      '[]'::jsonb
    )
  INTO v_total, v_data;

  RETURN jsonb_build_object(
    'data', v_data,
    'total', COALESCE(v_total, 0),
    'page_size', page_limit,
    'current_offset', page_offset
  );
END;
$$;

-- 4.2 Autocomplete distinct nama pengirim
CREATE OR REPLACE FUNCTION public.get_senders_name_distinct(result_limit INTEGER DEFAULT 3000)
RETURNS TABLE(name TEXT)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT s.name
  FROM db_kanggotan2.senders s
  WHERE s.name IS NOT NULL AND TRIM(s.name) <> ''
  ORDER BY s.name ASC
  LIMIT result_limit;
$$;

-- 4.3 Autocomplete distinct nama arwah
CREATE OR REPLACE FUNCTION public.get_arwahs_name_distinct(result_limit INTEGER DEFAULT 10000)
RETURNS TABLE(name TEXT)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT a.arwah_name AS name
  FROM db_kanggotan2.arwahs a
  WHERE a.arwah_name IS NOT NULL AND TRIM(a.arwah_name) <> ''
  ORDER BY a.arwah_name ASC
  LIMIT result_limit;
$$;

-- 4.4 Autocomplete distinct alamat / makam
CREATE OR REPLACE FUNCTION public.get_address_distinct(result_limit INTEGER DEFAULT 10000)
RETURNS TABLE(name TEXT)
LANGUAGE sql
STABLE
AS $$
  SELECT DISTINCT addr AS name
  FROM (
    SELECT address AS addr FROM db_kanggotan2.senders
    UNION
    SELECT arwah_address AS addr FROM db_kanggotan2.arwahs
  ) t
  WHERE addr IS NOT NULL AND TRIM(addr) <> ''
  ORDER BY addr ASC
  LIMIT result_limit;
$$;

-- 4.5 Insert sender + daftar arwah sekaligus secara atomik
CREATE OR REPLACE FUNCTION public.insert_sender_with_arwahs(
  p_name TEXT,
  p_address TEXT,
  p_arwahs JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_sender_id BIGINT;
BEGIN
  INSERT INTO db_kanggotan2.senders (name, address)
  VALUES (TRIM(p_name), TRIM(COALESCE(p_address, '')))
  RETURNING id INTO v_sender_id;

  INSERT INTO db_kanggotan2.arwahs (sender_id, arwah_name, arwah_address)
  SELECT
    v_sender_id,
    TRIM(elem->>'arwah_name'),
    TRIM(COALESCE(elem->>'arwah_address', ''))
  FROM jsonb_array_elements(COALESCE(p_arwahs, '[]'::jsonb)) AS elem
  WHERE TRIM(COALESCE(elem->>'arwah_name', '')) <> '';

  RETURN jsonb_build_object('success', true, 'sender_id', v_sender_id);
END;
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES & GRANTS
-- ============================================================================

-- Aktifkan RLS di semua tabel
ALTER TABLE db_kanggotan2.senders ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.arwahs ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.kegiatan_kategori ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.lomba ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.pertandingan ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.sponsor ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.organisasi_profil ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.pengurus ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.artikel ENABLE ROW LEVEL SECURITY;
ALTER TABLE db_kanggotan2.galeri ENABLE ROW LEVEL SECURITY;

-- senders (publik baca untuk Haul Massal, CRUD hanya authenticated)
DROP POLICY IF EXISTS "public read senders" ON db_kanggotan2.senders;
DROP POLICY IF EXISTS "auth insert senders" ON db_kanggotan2.senders;
DROP POLICY IF EXISTS "auth update senders" ON db_kanggotan2.senders;
DROP POLICY IF EXISTS "auth delete senders" ON db_kanggotan2.senders;
CREATE POLICY "public read senders" ON db_kanggotan2.senders FOR SELECT USING (true);
CREATE POLICY "auth insert senders" ON db_kanggotan2.senders FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update senders" ON db_kanggotan2.senders FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete senders" ON db_kanggotan2.senders FOR DELETE TO authenticated USING (true);

-- arwahs
DROP POLICY IF EXISTS "public read arwahs" ON db_kanggotan2.arwahs;
DROP POLICY IF EXISTS "auth insert arwahs" ON db_kanggotan2.arwahs;
DROP POLICY IF EXISTS "auth update arwahs" ON db_kanggotan2.arwahs;
DROP POLICY IF EXISTS "auth delete arwahs" ON db_kanggotan2.arwahs;
CREATE POLICY "public read arwahs" ON db_kanggotan2.arwahs FOR SELECT USING (true);
CREATE POLICY "auth insert arwahs" ON db_kanggotan2.arwahs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update arwahs" ON db_kanggotan2.arwahs FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete arwahs" ON db_kanggotan2.arwahs FOR DELETE TO authenticated USING (true);

-- kegiatan_kategori
DROP POLICY IF EXISTS "public read kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori;
DROP POLICY IF EXISTS "auth insert kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori;
DROP POLICY IF EXISTS "auth update kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori;
DROP POLICY IF EXISTS "auth delete kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori;
CREATE POLICY "public read kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori FOR SELECT USING (true);
CREATE POLICY "auth insert kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete kegiatan_kategori" ON db_kanggotan2.kegiatan_kategori FOR DELETE TO authenticated USING (true);

-- kegiatan (publik hanya baca yang published)
DROP POLICY IF EXISTS "public read kegiatan" ON db_kanggotan2.kegiatan;
DROP POLICY IF EXISTS "auth insert kegiatan" ON db_kanggotan2.kegiatan;
DROP POLICY IF EXISTS "auth update kegiatan" ON db_kanggotan2.kegiatan;
DROP POLICY IF EXISTS "auth delete kegiatan" ON db_kanggotan2.kegiatan;
CREATE POLICY "public read kegiatan" ON db_kanggotan2.kegiatan FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert kegiatan" ON db_kanggotan2.kegiatan FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update kegiatan" ON db_kanggotan2.kegiatan FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete kegiatan" ON db_kanggotan2.kegiatan FOR DELETE TO authenticated USING (true);

-- lomba
DROP POLICY IF EXISTS "public read lomba" ON db_kanggotan2.lomba;
DROP POLICY IF EXISTS "auth insert lomba" ON db_kanggotan2.lomba;
DROP POLICY IF EXISTS "auth update lomba" ON db_kanggotan2.lomba;
DROP POLICY IF EXISTS "auth delete lomba" ON db_kanggotan2.lomba;
CREATE POLICY "public read lomba" ON db_kanggotan2.lomba FOR SELECT USING (true);
CREATE POLICY "auth insert lomba" ON db_kanggotan2.lomba FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update lomba" ON db_kanggotan2.lomba FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete lomba" ON db_kanggotan2.lomba FOR DELETE TO authenticated USING (true);

-- pertandingan
DROP POLICY IF EXISTS "public read pertandingan" ON db_kanggotan2.pertandingan;
DROP POLICY IF EXISTS "auth insert pertandingan" ON db_kanggotan2.pertandingan;
DROP POLICY IF EXISTS "auth update pertandingan" ON db_kanggotan2.pertandingan;
DROP POLICY IF EXISTS "auth delete pertandingan" ON db_kanggotan2.pertandingan;
CREATE POLICY "public read pertandingan" ON db_kanggotan2.pertandingan FOR SELECT USING (true);
CREATE POLICY "auth insert pertandingan" ON db_kanggotan2.pertandingan FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update pertandingan" ON db_kanggotan2.pertandingan FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete pertandingan" ON db_kanggotan2.pertandingan FOR DELETE TO authenticated USING (true);

-- sponsor
DROP POLICY IF EXISTS "public read sponsor" ON db_kanggotan2.sponsor;
DROP POLICY IF EXISTS "auth insert sponsor" ON db_kanggotan2.sponsor;
DROP POLICY IF EXISTS "auth update sponsor" ON db_kanggotan2.sponsor;
DROP POLICY IF EXISTS "auth delete sponsor" ON db_kanggotan2.sponsor;
CREATE POLICY "public read sponsor" ON db_kanggotan2.sponsor FOR SELECT USING (true);
CREATE POLICY "auth insert sponsor" ON db_kanggotan2.sponsor FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update sponsor" ON db_kanggotan2.sponsor FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete sponsor" ON db_kanggotan2.sponsor FOR DELETE TO authenticated USING (true);

-- organisasi_profil
DROP POLICY IF EXISTS "public read organisasi_profil" ON db_kanggotan2.organisasi_profil;
DROP POLICY IF EXISTS "auth insert organisasi_profil" ON db_kanggotan2.organisasi_profil;
DROP POLICY IF EXISTS "auth update organisasi_profil" ON db_kanggotan2.organisasi_profil;
CREATE POLICY "public read organisasi_profil" ON db_kanggotan2.organisasi_profil FOR SELECT USING (true);
CREATE POLICY "auth insert organisasi_profil" ON db_kanggotan2.organisasi_profil FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update organisasi_profil" ON db_kanggotan2.organisasi_profil FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- pengurus
DROP POLICY IF EXISTS "public read pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth insert pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth update pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth delete pengurus" ON db_kanggotan2.pengurus;
CREATE POLICY "public read pengurus" ON db_kanggotan2.pengurus FOR SELECT USING (is_active = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert pengurus" ON db_kanggotan2.pengurus FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update pengurus" ON db_kanggotan2.pengurus FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete pengurus" ON db_kanggotan2.pengurus FOR DELETE TO authenticated USING (true);

-- artikel
DROP POLICY IF EXISTS "public read artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth insert artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth update artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth delete artikel" ON db_kanggotan2.artikel;
CREATE POLICY "public read artikel" ON db_kanggotan2.artikel FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert artikel" ON db_kanggotan2.artikel FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update artikel" ON db_kanggotan2.artikel FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete artikel" ON db_kanggotan2.artikel FOR DELETE TO authenticated USING (true);

-- galeri
DROP POLICY IF EXISTS "public read galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth insert galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth update galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth delete galeri" ON db_kanggotan2.galeri;
CREATE POLICY "public read galeri" ON db_kanggotan2.galeri FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert galeri" ON db_kanggotan2.galeri FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update galeri" ON db_kanggotan2.galeri FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete galeri" ON db_kanggotan2.galeri FOR DELETE TO authenticated USING (true);

-- Grants
GRANT USAGE ON SCHEMA db_kanggotan2 TO anon, authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA db_kanggotan2 TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA db_kanggotan2 TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA db_kanggotan2 TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.get_senders_with_arwahs(INTEGER, INTEGER, INTEGER, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_senders_name_distinct(INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_arwahs_name_distinct(INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_address_distinct(INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.insert_sender_with_arwahs(TEXT, TEXT, JSONB) TO authenticated, service_role;

-- ============================================================================
-- 6. STORAGE BUCKET "sponsors" (dipakai untuk logo/foto sponsor & galeri)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sponsors',
  'sponsors',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "public read sponsors bucket" ON storage.objects;
DROP POLICY IF EXISTS "auth upload sponsors bucket" ON storage.objects;
DROP POLICY IF EXISTS "auth update sponsors bucket" ON storage.objects;
DROP POLICY IF EXISTS "auth delete sponsors bucket" ON storage.objects;

CREATE POLICY "public read sponsors bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'sponsors');
CREATE POLICY "auth upload sponsors bucket" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'sponsors');
CREATE POLICY "auth update sponsors bucket" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'sponsors') WITH CHECK (bucket_id = 'sponsors');
CREATE POLICY "auth delete sponsors bucket" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'sponsors');

-- ============================================================================
-- 7. SEED DATA IDEMPOTENT (Organisasi, Pengurus, Semarak Kemerdekaan 2026 & Voli)
-- ============================================================================

-- 7.1 Profil Organisasi
INSERT INTO db_kanggotan2.organisasi_profil (
  id, nama_organisasi, sub_nama, naungan, fokus_kegiatan, wilayah, alamat_lengkap,
  hero_judul, hero_deskripsi, tentang_judul, tentang_deskripsi,
  visi, misi, peran_bidang,
  whatsapp_number, whatsapp_display, instagram_handle, instagram_url
)
VALUES (
  1,
  'RISMA Kanggotan Lor',
  'Remaja Masjid At-Ta''awun',
  'Takmir Masjid At-Ta''awun',
  'Pembinaan ibadah, sosial & kepemudaan',
  'Kanggotan Lor, Pleret, Bantul, DIY',
  'Masjid At-Ta''awun, Kanggotan Lor, Pleret, Bantul, Yogyakarta',
  'Membangun generasi muda yang berakhlak & bermanfaat',
  'Website resmi RISMA Kanggotan Lor. Wadah pembinaan keagamaan, penggerak kegiatan kemasjidan, dan kolaborasi sosial kepemudaan bersama warga Kanggotan Lor, Yogyakarta.',
  'Mengabdi untuk masjid & masyarakat Kanggotan Lor',
  'Didirikan untuk menopang seluruh kegiatan keagamaan di lingkungan Kanggotan Lor, RISMA bergerak di bawah bimbingan Takmir Masjid At-Ta''awun dalam pembinaan ibadah, literasi keagamaan, dan kolaborasi sosial bersama warga.',
  'Mewujudkan generasi muda yang beriman, berilmu, dan berdaya guna bagi masjid dan masyarakat sekitar.',
  '[
    "Pembinaan ibadah dan akhlak remaja masjid.",
    "Penguatan literasi keagamaan dan keterampilan sosial.",
    "Kolaborasi kegiatan sosial dengan warga Kanggotan Lor."
  ]'::jsonb,
  '[
    {
      "judul": "Pendukung kegiatan masjid",
      "deskripsi": "Mendukung pelaksanaan kegiatan masjid seperti persiapan dan pelayanan pengajian, pengaturan perlengkapan, dan koordinasi teknis bersama Takmir."
    },
    {
      "judul": "Sosial masyarakat & kepemudaan",
      "deskripsi": "Bakti lingkungan, sinoman, turnamen olahraga warga, serta kolaborasi kepemudaan untuk memperkuat solidaritas masyarakat Kanggotan Lor."
    }
  ]'::jsonb,
  '6281247759998',
  '0812-4775-9998',
  '@rismakanggotanlor',
  'https://instagram.com/rismakanggotanlor'
)
ON CONFLICT (id) DO NOTHING;

-- 7.2 Struktur Pengurus Inti
INSERT INTO db_kanggotan2.pengurus (nama, jabatan, divisi, periode, kontak, sort_order, is_active)
SELECT v.nama, v.jabatan, v.divisi, v.periode, v.kontak, v.sort_order, true
FROM (
  VALUES
    ('Takmir Masjid At-Ta''awun', 'Pelindung',   'Pengurus Inti', '2025–2027', NULL, 1),
    ('Andi Dwi',                  'Ketua',       'Pengurus Inti', '2025–2027', NULL, 2),
    ('Hera Aulia',                'Wakil Ketua', 'Pengurus Inti', '2025–2027', NULL, 3),
    ('Annisa Eka',                'Sekretaris',  'Pengurus Inti', '2025–2027', NULL, 4),
    ('Sifa Della',                'Bendahara',   'Pengurus Inti', '2025–2027', NULL, 5)
) AS v(nama, jabatan, divisi, periode, kontak, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM db_kanggotan2.pengurus p WHERE p.nama = v.nama AND p.jabatan = v.jabatan
);

-- Catatan: Data senders, arwahs, kegiatan_kategori, kegiatan, lomba, pertandingan, dan sponsor
-- diimpor dari file supabase-data-export.sql (agar ID asli, skor pertandingan, dan relasi tetap sama).

-- ============================================================================
-- 8. PROJECT-SCOPED USER ROLES (db_kanggotan2.user_roles)
-- Aman untuk Supabase multi-project (tidak mencampur user/role antar project).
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

REVOKE ALL ON db_kanggotan2.user_roles FROM anon, authenticated;
GRANT SELECT ON db_kanggotan2.user_roles TO authenticated;
GRANT ALL ON db_kanggotan2.user_roles TO service_role;


-- ============================================================================
-- 9. DATA RISMA (roles TEXT[] + jabatan) — db_kanggotan2.data_risma
-- Pengurus selalu memiliki role 'risma'; PRA terpisah dari 'risma'/'pengurus'.
-- ============================================================================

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

REVOKE ALL ON db_kanggotan2.data_risma FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.data_risma TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.data_risma_id_seq TO authenticated;
GRANT ALL ON db_kanggotan2.data_risma TO service_role;

-- ============================================================================
-- 10. DOKUMEN RISMA (Undangan, Surat Izin, Pawartos) — raw data only
-- ============================================================================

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

CREATE UNIQUE INDEX IF NOT EXISTS idx_dokumen_risma_verify_token
  ON db_kanggotan2.dokumen_risma (verify_token);

CREATE INDEX IF NOT EXISTS idx_dokumen_risma_jenis_tanggal
  ON db_kanggotan2.dokumen_risma (jenis, tanggal_surat DESC, id DESC);

DROP TRIGGER IF EXISTS trg_dokumen_risma_updated_at ON db_kanggotan2.dokumen_risma;
CREATE TRIGGER trg_dokumen_risma_updated_at
  BEFORE UPDATE ON db_kanggotan2.dokumen_risma
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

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

REVOKE ALL ON db_kanggotan2.dokumen_risma FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.dokumen_risma TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.dokumen_risma_id_seq TO authenticated;
GRANT ALL ON db_kanggotan2.dokumen_risma TO service_role;

-- ============================================================================
-- 11. TANDA TANGAN GLOBAL (db_kanggotan2.dokumen_ttd)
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

INSERT INTO db_kanggotan2.dokumen_ttd (nama, jabatan, image_url, is_default)
SELECT
  'Annisa Eka',
  'Sekretaris',
  'https://db.arkane.my.id/storage/v1/object/public/sponsors/ttd/ttd-annisa-eka.png',
  true
WHERE NOT EXISTS (
  SELECT 1 FROM db_kanggotan2.dokumen_ttd WHERE nama = 'Annisa Eka'
);
