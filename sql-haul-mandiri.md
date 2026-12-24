-- ============================================================================
-- SQL Plan / Migration: Pendaftaran & Pembayaran Mandiri Haul Massal (3 Metode)
-- Schema: db_kanggotan2 (terintegrasi dengan tabel eksisting senders & arwahs)
-- Jalankan di Supabase SQL Editor saat mulai implementasi Tahap 1.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS db_kanggotan2;

CREATE OR REPLACE FUNCTION db_kanggotan2.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. TABEL KONFIGURASI HAUL PER TAHUN (db_kanggotan2.haul_settings)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.haul_settings (
  year SMALLINT PRIMARY KEY CHECK (year BETWEEN 2018 AND 2100),
  price_per_arwah INTEGER NOT NULL DEFAULT 5000 CHECK (price_per_arwah >= 0),
  is_open BOOLEAN NOT NULL DEFAULT false,
  open_at TIMESTAMPTZ,
  close_at TIMESTAMPTZ,
  allow_qris BOOLEAN NOT NULL DEFAULT true,
  allow_cash_booking BOOLEAN NOT NULL DEFAULT true,
  qris_expiry_minutes INTEGER NOT NULL DEFAULT 30 CHECK (qris_expiry_minutes BETWEEN 5 AND 1440),
  cash_deadline_at TIMESTAMPTZ,
  max_pending_cash_per_phone INTEGER NOT NULL DEFAULT 2 CHECK (max_pending_cash_per_phone BETWEEN 1 AND 20),
  qris_amount_strategy TEXT NOT NULL DEFAULT 'smart_plus'
    CHECK (qris_amount_strategy IN ('smart_plus', 'random_plus', 'smart_minus', 'random_minus', 'exact')),
  panitia_whatsapp TEXT NOT NULL DEFAULT '6281247759998',
  announcement TEXT NOT NULL DEFAULT 'Biaya Rp 5.000 per arwah digunakan untuk konsumsi para hafidz pembaca Al-Qur''an 30 juz dan operasional Haul Massal Masjid At-Ta''awun Kanggotan Lor.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_haul_settings_updated_at ON db_kanggotan2.haul_settings;
CREATE TRIGGER trg_haul_settings_updated_at
  BEFORE UPDATE ON db_kanggotan2.haul_settings
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- 2. TABEL STAGING PESANAN MANDIRI (db_kanggotan2.haul_orders)
--    Menampung Metode 1 (qris) & Metode 2 (cash_panitia) sebelum dipromosikan
--    ke tabel publik senders & arwahs saat status berubah menjadi 'paid'.
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.haul_orders (
  id BIGSERIAL PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  year SMALLINT NOT NULL CHECK (year BETWEEN 2018 AND 2100),
  sender_name TEXT NOT NULL,
  sender_address TEXT NOT NULL DEFAULT '',
  sender_phone TEXT NOT NULL,
  arwah_count INTEGER NOT NULL CHECK (arwah_count BETWEEN 1 AND 50),
  price_per_arwah INTEGER NOT NULL CHECK (price_per_arwah >= 0),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  unique_code INTEGER NOT NULL DEFAULT 0,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('qris', 'cash_panitia')),
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'expired', 'cancelled')),
  needs_manual_review BOOLEAN NOT NULL DEFAULT false,
  gateway_trx_id TEXT UNIQUE,
  gateway_dynamic_qris TEXT,
  gateway_payer_name TEXT,
  gateway_mutation_id TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  verified_by TEXT,
  promoted_sender_id BIGINT UNIQUE REFERENCES db_kanggotan2.senders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes untuk dashboard panitia, anti-spam per nomor WA, lookup & sweeper expiry
CREATE INDEX IF NOT EXISTS idx_haul_orders_year_status_created
  ON db_kanggotan2.haul_orders (year, payment_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_haul_orders_year_method_status
  ON db_kanggotan2.haul_orders (year, payment_method, payment_status);

CREATE INDEX IF NOT EXISTS idx_haul_orders_phone_year
  ON db_kanggotan2.haul_orders (sender_phone, year, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_haul_orders_pending_expires
  ON db_kanggotan2.haul_orders (expires_at)
  WHERE payment_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_haul_orders_manual_review
  ON db_kanggotan2.haul_orders (year, created_at DESC)
  WHERE needs_manual_review = true AND payment_status = 'pending';

DROP TRIGGER IF EXISTS trg_haul_orders_updated_at ON db_kanggotan2.haul_orders;
CREATE TRIGGER trg_haul_orders_updated_at
  BEFORE UPDATE ON db_kanggotan2.haul_orders
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.set_updated_at();

-- ============================================================================
-- 3. TABEL DETAIL ARWAH PER PESANAN (db_kanggotan2.haul_order_items)
-- ============================================================================
CREATE TABLE IF NOT EXISTS db_kanggotan2.haul_order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES db_kanggotan2.haul_orders(id) ON DELETE CASCADE,
  arwah_name TEXT NOT NULL,
  arwah_address TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_haul_order_items_order_sort
  ON db_kanggotan2.haul_order_items (order_id, sort_order, id);

-- ============================================================================
-- 4. RPC ATOMIK: PROMOSI PESANAN LUNAS KE TABEL EKSISTING (senders & arwahs)
--    - Menggunakan FOR UPDATE row lock (idempotent, anti dobel insert saat
--      webhook & polling datang bersamaan).
--    - Dapat dipanggil untuk Metode 1 (QRIS) maupun Metode 2 (Tunai Panitia).
-- ============================================================================
CREATE OR REPLACE FUNCTION public.promote_haul_order(
  p_order_code TEXT,
  p_verified_by TEXT DEFAULT 'webhook',
  p_paid_at TIMESTAMPTZ DEFAULT now(),
  p_payer_name TEXT DEFAULT NULL,
  p_mutation_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order db_kanggotan2.haul_orders%ROWTYPE;
  v_sender_id BIGINT;
  v_inserted_arwahs INTEGER := 0;
BEGIN
  -- Kunci baris order agar proses promosi 100% atomik & anti race-condition
  SELECT *
  INTO v_order
  FROM db_kanggotan2.haul_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan dengan kode % tidak ditemukan.', p_order_code;
  END IF;

  -- Idempotent: jika sudah pernah dipromosikan, langsung kembalikan sender_id yang ada
  IF v_order.promoted_sender_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'already_promoted', true,
      'order_code', v_order.order_code,
      'sender_id', v_order.promoted_sender_id,
      'payment_status', v_order.payment_status
    );
  END IF;

  IF v_order.payment_status = 'cancelled' THEN
    RAISE EXCEPTION 'Pesanan % sudah dibatalkan dan tidak dapat disahkan.', p_order_code;
  END IF;

  -- Insert pengirim ke tabel arsip eksisting db_kanggotan2.senders
  INSERT INTO db_kanggotan2.senders (name, phone, address)
  VALUES (
    TRIM(v_order.sender_name),
    TRIM(v_order.sender_phone),
    TRIM(COALESCE(v_order.sender_address, ''))
  )
  RETURNING id INTO v_sender_id;

  -- Insert seluruh daftar arwah ke tabel arsip eksisting db_kanggotan2.arwahs
  INSERT INTO db_kanggotan2.arwahs (sender_id, arwah_name, arwah_address)
  SELECT
    v_sender_id,
    TRIM(i.arwah_name),
    TRIM(COALESCE(i.arwah_address, ''))
  FROM db_kanggotan2.haul_order_items i
  WHERE i.order_id = v_order.id
    AND TRIM(COALESCE(i.arwah_name, '')) <> ''
  ORDER BY i.sort_order ASC, i.id ASC;

  GET DIAGNOSTICS v_inserted_arwahs = ROW_COUNT;

  -- Tandai order sebagai paid & simpan relasi ke promoted_sender_id
  UPDATE db_kanggotan2.haul_orders
  SET
    payment_status = 'paid',
    needs_manual_review = false,
    paid_at = COALESCE(p_paid_at, now()),
    verified_by = COALESCE(NULLIF(TRIM(p_verified_by), ''), 'webhook'),
    gateway_payer_name = COALESCE(NULLIF(TRIM(p_payer_name), ''), gateway_payer_name),
    gateway_mutation_id = COALESCE(NULLIF(TRIM(p_mutation_id), ''), gateway_mutation_id),
    promoted_sender_id = v_sender_id
  WHERE id = v_order.id;

  RETURN jsonb_build_object(
    'already_promoted', false,
    'order_code', v_order.order_code,
    'sender_id', v_sender_id,
    'arwah_count', v_inserted_arwahs,
    'payment_status', 'paid'
  );
END;
$$;

-- Helper opsional: tandai pesanan pending yang lewat expires_at sebagai expired
CREATE OR REPLACE FUNCTION public.expire_overdue_haul_orders()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  UPDATE db_kanggotan2.haul_orders
  SET
    payment_status = 'expired',
    needs_manual_review = false
  WHERE payment_status = 'pending'
    AND expires_at <= now();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS) — PRIVASI NO. WA TERJAGA KETAT
-- ============================================================================

-- 5.1 haul_settings: publik boleh baca konfigurasi (tarif, buka/tutup, batas waktu),
--     namun HANYA superadmin (db_kanggotan2.user_roles.role = 'superadmin') yang boleh ubah.
ALTER TABLE db_kanggotan2.haul_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read haul_settings" ON db_kanggotan2.haul_settings;
DROP POLICY IF EXISTS "auth write haul_settings" ON db_kanggotan2.haul_settings;
DROP POLICY IF EXISTS "superadmin write haul_settings" ON db_kanggotan2.haul_settings;

CREATE POLICY "public read haul_settings" ON db_kanggotan2.haul_settings
  FOR SELECT USING (true);

CREATE POLICY "superadmin write haul_settings" ON db_kanggotan2.haul_settings
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM db_kanggotan2.user_roles ur
      WHERE ur.user_id = (select auth.uid())
        AND ur.role = 'superadmin'
        AND ur.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM db_kanggotan2.user_roles ur
      WHERE ur.user_id = (select auth.uid())
        AND ur.role = 'superadmin'
        AND ur.is_active = true
    )
  );

-- 5.2 haul_orders: TIDAK ADA akses langsung anon (cegah kebocoran sender_phone).
--     Akses warga dilakukan lewat Next.js API Route (service_role) dengan masking No. WA.
ALTER TABLE db_kanggotan2.haul_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read haul_orders" ON db_kanggotan2.haul_orders;
DROP POLICY IF EXISTS "auth update haul_orders" ON db_kanggotan2.haul_orders;

CREATE POLICY "auth read haul_orders" ON db_kanggotan2.haul_orders
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "auth update haul_orders" ON db_kanggotan2.haul_orders
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- 5.3 haul_order_items: sama dengan haul_orders (hanya authenticated & service_role)
ALTER TABLE db_kanggotan2.haul_order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth read haul_order_items" ON db_kanggotan2.haul_order_items;

CREATE POLICY "auth read haul_order_items" ON db_kanggotan2.haul_order_items
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

-- ============================================================================
-- 6. GRANTS
-- ============================================================================
GRANT USAGE ON SCHEMA db_kanggotan2 TO anon, authenticated, service_role;

-- haul_settings
GRANT SELECT ON db_kanggotan2.haul_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON db_kanggotan2.haul_settings TO authenticated;
GRANT ALL ON db_kanggotan2.haul_settings TO service_role;

-- haul_orders & haul_order_items (cabut total akses anon!)
REVOKE ALL ON db_kanggotan2.haul_orders FROM anon;
REVOKE ALL ON db_kanggotan2.haul_order_items FROM anon;

GRANT SELECT, UPDATE ON db_kanggotan2.haul_orders TO authenticated;
GRANT SELECT ON db_kanggotan2.haul_order_items TO authenticated;

GRANT ALL ON db_kanggotan2.haul_orders TO service_role;
GRANT ALL ON db_kanggotan2.haul_order_items TO service_role;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.haul_orders_id_seq TO service_role;
GRANT USAGE, SELECT ON SEQUENCE db_kanggotan2.haul_order_items_id_seq TO service_role;

-- RPC execution permissions (hanya service_role & authenticated, TIDAK untuk anon)
REVOKE ALL ON FUNCTION public.promote_haul_order(TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.promote_haul_order(TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.expire_overdue_haul_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expire_overdue_haul_orders() TO authenticated, service_role;

-- ============================================================================
-- 7. SEED AWAL KONFIGURASI TAHUN BERJALAN (IDEMPOTENT, DEFAULT TERTUTUP)
-- ============================================================================
INSERT INTO db_kanggotan2.haul_settings (
  year,
  price_per_arwah,
  is_open,
  allow_qris,
  allow_cash_booking,
  qris_expiry_minutes,
  cash_deadline_at,
  max_pending_cash_per_phone,
  qris_amount_strategy
)
VALUES (
  EXTRACT(YEAR FROM now())::SMALLINT,
  5000,
  false,
  true,
  true,
  30,
  NULL,
  2,
  'smart_plus'
)
ON CONFLICT (year) DO NOTHING;
