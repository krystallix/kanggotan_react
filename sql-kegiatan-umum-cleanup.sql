-- ============================================================================
-- Pembersihan Data Kegiatan Umum & Seed Kategori Baru
-- Schema: db_kanggotan2
-- Aman: Melepas relasi lomba & sponsor terlebih dahulu agar tidak ikut terhapus
--       oleh ON DELETE CASCADE saat kategori/kegiatan lama dibersihkan.
-- ============================================================================

BEGIN;

-- 1. Lepas relasi lomba & sponsor dari kategori/kegiatan Kemerdekaan & Ramadhan
--    (Data lomba, pertandingan, dan sponsor tetap 100% aman!)
UPDATE db_kanggotan2.lomba l
SET kegiatan_id = NULL
FROM db_kanggotan2.kegiatan k
JOIN db_kanggotan2.kegiatan_kategori kk ON kk.id = k.kategori_id
WHERE l.kegiatan_id = k.id
  AND (
    kk.name ILIKE '%kemerdekaan%'
    OR kk.name ILIKE '%agustus%'
    OR kk.name ILIKE '%hut%ri%'
    OR kk.name ILIKE '%ramadhan%'
    OR kk.name ILIKE '%ramadan%'
  );

UPDATE db_kanggotan2.sponsor s
SET kategori_id = NULL
FROM db_kanggotan2.kegiatan_kategori kk
WHERE s.kategori_id = kk.id
  AND (
    kk.name ILIKE '%kemerdekaan%'
    OR kk.name ILIKE '%agustus%'
    OR kk.name ILIKE '%hut%ri%'
    OR kk.name ILIKE '%ramadhan%'
    OR kk.name ILIKE '%ramadan%'
  );

-- 2. Hapus kegiatan lama milik kategori Kemerdekaan & Ramadhan dari tabel kegiatan umum
DELETE FROM db_kanggotan2.kegiatan k
USING db_kanggotan2.kegiatan_kategori kk
WHERE k.kategori_id = kk.id
  AND (
    kk.name ILIKE '%kemerdekaan%'
    OR kk.name ILIKE '%agustus%'
    OR kk.name ILIKE '%hut%ri%'
    OR kk.name ILIKE '%ramadhan%'
    OR kk.name ILIKE '%ramadan%'
  );

-- 3. Hapus kategori lama (Kemerdekaan & Ramadhan) dari kegiatan_kategori
DELETE FROM db_kanggotan2.kegiatan_kategori
WHERE name ILIKE '%kemerdekaan%'
   OR name ILIKE '%agustus%'
   OR name ILIKE '%hut%ri%'
   OR name ILIKE '%ramadhan%'
   OR name ILIKE '%ramadan%';

-- 4. Seed kategori kegiatan umum yang baru (idempotent)
INSERT INTO db_kanggotan2.kegiatan_kategori (name, description, icon, sort_order, is_active)
VALUES
  ('Pengajian', 'Pengajian rutin, kajian remaja, dan majelis taklim', 'BookOpen', 1, true),
  ('Kerja Bakti', 'Gotong royong kebersihan masjid dan lingkungan', 'Wrench', 2, true),
  ('Peringatan Hari Besar', 'Maulid Nabi, Isra Mi''raj, Tahun Baru Islam, dll', 'CalendarDays', 3, true),
  ('Bakti Sosial', 'Santunan, donor darah, dan kegiatan sosial warga', 'HeartHandshake', 4, true),
  ('Rapat & Musyawarah', 'Rapat koordinasi dan musyawarah pengurus RISMA', 'Users', 5, true)
ON CONFLICT (name) DO NOTHING;

COMMIT;
