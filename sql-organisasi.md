-- SQL Migration: Profil Organisasi & Struktur Pengurus (db_kanggotan2)
-- Jalankan di Supabase SQL Editor.

CREATE SCHEMA IF NOT EXISTS db_kanggotan2;

-- ============================================================
-- 1. Tabel Profil Organisasi (Single-row config, id = 1)
-- ============================================================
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

CREATE OR REPLACE FUNCTION db_kanggotan2.update_organisasi_profil_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_organisasi_profil_updated_at ON db_kanggotan2.organisasi_profil;
CREATE TRIGGER set_organisasi_profil_updated_at
  BEFORE UPDATE ON db_kanggotan2.organisasi_profil
  FOR EACH ROW
  EXECUTE FUNCTION db_kanggotan2.update_organisasi_profil_updated_at();

-- ============================================================
-- 2. Tabel Struktur Pengurus
-- ============================================================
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

CREATE OR REPLACE FUNCTION db_kanggotan2.update_pengurus_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_pengurus_updated_at ON db_kanggotan2.pengurus;
CREATE TRIGGER set_pengurus_updated_at
  BEFORE UPDATE ON db_kanggotan2.pengurus
  FOR EACH ROW
  EXECUTE FUNCTION db_kanggotan2.update_pengurus_updated_at();

-- ============================================================
-- 3. Row Level Security (SELECT publik, CRUD hanya authenticated)
-- ============================================================
ALTER TABLE db_kanggotan2.organisasi_profil ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read organisasi_profil" ON db_kanggotan2.organisasi_profil;
DROP POLICY IF EXISTS "auth insert organisasi_profil" ON db_kanggotan2.organisasi_profil;
DROP POLICY IF EXISTS "auth update organisasi_profil" ON db_kanggotan2.organisasi_profil;

CREATE POLICY "public read organisasi_profil" ON db_kanggotan2.organisasi_profil
  FOR SELECT USING (true);
CREATE POLICY "auth insert organisasi_profil" ON db_kanggotan2.organisasi_profil
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update organisasi_profil" ON db_kanggotan2.organisasi_profil
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

ALTER TABLE db_kanggotan2.pengurus ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth insert pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth update pengurus" ON db_kanggotan2.pengurus;
DROP POLICY IF EXISTS "auth delete pengurus" ON db_kanggotan2.pengurus;

CREATE POLICY "public read pengurus" ON db_kanggotan2.pengurus
  FOR SELECT USING (is_active = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert pengurus" ON db_kanggotan2.pengurus
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update pengurus" ON db_kanggotan2.pengurus
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete pengurus" ON db_kanggotan2.pengurus
  FOR DELETE TO authenticated USING (true);

-- ============================================================
-- 4. Grants
-- ============================================================
GRANT USAGE ON SCHEMA db_kanggotan2 TO anon, authenticated;
GRANT SELECT ON db_kanggotan2.organisasi_profil TO anon;
GRANT SELECT, INSERT, UPDATE ON db_kanggotan2.organisasi_profil TO authenticated;
GRANT SELECT ON db_kanggotan2.pengurus TO anon;
GRANT ALL ON db_kanggotan2.pengurus TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA db_kanggotan2 TO authenticated;

-- ============================================================
-- 5. Seed Awal (Idempotent)
-- ============================================================
INSERT INTO db_kanggotan2.organisasi_profil (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO db_kanggotan2.pengurus (nama, jabatan, divisi, periode, sort_order, is_active)
SELECT v.nama, v.jabatan, v.divisi, v.periode, v.sort_order, true
FROM (
  VALUES
    ('Takmir Masjid At-Ta''awun', 'Pelindung', 'Pengurus Inti', '2025–2027', 1),
    ('Andi Dwi', 'Ketua', 'Pengurus Inti', '2025–2027', 2),
    ('Hera Aulia', 'Wakil Ketua', 'Pengurus Inti', '2025–2027', 3),
    ('Annisa Eka', 'Sekretaris', 'Pengurus Inti', '2025–2027', 4),
    ('Sifa Della', 'Bendahara', 'Pengurus Inti', '2025–2027', 5)
) AS v(nama, jabatan, divisi, periode, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM db_kanggotan2.pengurus);


-- ============================================================
-- 6. Tabel Artikel / Berita (tanpa data dummy)
-- ============================================================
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

CREATE OR REPLACE FUNCTION db_kanggotan2.update_artikel_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_artikel_updated_at ON db_kanggotan2.artikel;
CREATE TRIGGER set_artikel_updated_at
  BEFORE UPDATE ON db_kanggotan2.artikel
  FOR EACH ROW
  EXECUTE FUNCTION db_kanggotan2.update_artikel_updated_at();

ALTER TABLE db_kanggotan2.artikel ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth insert artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth update artikel" ON db_kanggotan2.artikel;
DROP POLICY IF EXISTS "auth delete artikel" ON db_kanggotan2.artikel;

CREATE POLICY "public read artikel" ON db_kanggotan2.artikel
  FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert artikel" ON db_kanggotan2.artikel
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update artikel" ON db_kanggotan2.artikel
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete artikel" ON db_kanggotan2.artikel
  FOR DELETE TO authenticated USING (true);

GRANT SELECT ON db_kanggotan2.artikel TO anon;
GRANT ALL ON db_kanggotan2.artikel TO authenticated;

-- ============================================================
-- 7. Tabel Galeri Dokumentasi (tanpa data dummy)
-- ============================================================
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

CREATE OR REPLACE FUNCTION db_kanggotan2.update_galeri_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_galeri_updated_at ON db_kanggotan2.galeri;
CREATE TRIGGER set_galeri_updated_at
  BEFORE UPDATE ON db_kanggotan2.galeri
  FOR EACH ROW
  EXECUTE FUNCTION db_kanggotan2.update_galeri_updated_at();

ALTER TABLE db_kanggotan2.galeri ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public read galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth insert galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth update galeri" ON db_kanggotan2.galeri;
DROP POLICY IF EXISTS "auth delete galeri" ON db_kanggotan2.galeri;

CREATE POLICY "public read galeri" ON db_kanggotan2.galeri
  FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "auth insert galeri" ON db_kanggotan2.galeri
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "auth update galeri" ON db_kanggotan2.galeri
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth delete galeri" ON db_kanggotan2.galeri
  FOR DELETE TO authenticated USING (true);

GRANT SELECT ON db_kanggotan2.galeri TO anon;
GRANT ALL ON db_kanggotan2.galeri TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA db_kanggotan2 TO authenticated;
