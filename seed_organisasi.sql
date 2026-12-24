-- =============================================================
-- SEED: Profil Organisasi & Struktur Pengurus RISMA Kanggotan Lor
-- Prasyarat: Jalankan skema di sql-organisasi.md terlebih dahulu.
-- Catatan: Tabel artikel & galeri sengaja tidak di-seed (tanpa data dummy).
-- =============================================================

-- 1. Profil Organisasi (upsert singleton id = 1)
INSERT INTO db_kanggotan2.organisasi_profil (
  id,
  nama_organisasi,
  sub_nama,
  naungan,
  fokus_kegiatan,
  wilayah,
  alamat_lengkap,
  hero_judul,
  hero_deskripsi,
  tentang_judul,
  tentang_deskripsi,
  visi,
  misi,
  peran_bidang,
  whatsapp_number,
  whatsapp_display,
  instagram_handle,
  instagram_url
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
ON CONFLICT (id) DO UPDATE SET
  nama_organisasi   = EXCLUDED.nama_organisasi,
  sub_nama          = EXCLUDED.sub_nama,
  naungan           = EXCLUDED.naungan,
  fokus_kegiatan    = EXCLUDED.fokus_kegiatan,
  wilayah           = EXCLUDED.wilayah,
  alamat_lengkap    = EXCLUDED.alamat_lengkap,
  hero_judul        = EXCLUDED.hero_judul,
  hero_deskripsi    = EXCLUDED.hero_deskripsi,
  tentang_judul     = EXCLUDED.tentang_judul,
  tentang_deskripsi = EXCLUDED.tentang_deskripsi,
  visi              = EXCLUDED.visi,
  misi              = EXCLUDED.misi,
  peran_bidang      = EXCLUDED.peran_bidang,
  whatsapp_number   = EXCLUDED.whatsapp_number,
  whatsapp_display  = EXCLUDED.whatsapp_display,
  instagram_handle  = EXCLUDED.instagram_handle,
  instagram_url     = EXCLUDED.instagram_url;

-- 2. Struktur Pengurus Inti (idempotent: cek nama + jabatan agar tidak duplikat)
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
  SELECT 1
  FROM db_kanggotan2.pengurus p
  WHERE p.nama = v.nama AND p.jabatan = v.jabatan
);
