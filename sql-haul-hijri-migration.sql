-- ============================================================================
-- Migrasi Haul Massal: Tahun Masehi -> Tahun Hijriah (hijri_year)
-- Schema: db_kanggotan2
-- Tujuan: Mendukung 2x bulan Sya'ban dalam 1 tahun Masehi (contoh: 1448 H & 1449 H di 2027)
-- Catatan: Aman dijalankan berulang (idempotent) & backward-compatible dengan
--          kode aplikasi yang masih mengirim tahun Masehi sebelum frontend di-update.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. TABEL db_kanggotan2.senders -> tambah kolom hijri_year
-- ============================================================================
ALTER TABLE db_kanggotan2.senders
  ADD COLUMN IF NOT EXISTS hijri_year SMALLINT;

-- Backfill data eksisting (2018-2026: 1x Sya'ban per tahun Masehi, selisih 579 tahun)
-- 2018 -> 1439 H, ..., 2025 -> 1446 H, 2026 -> 1447 H
UPDATE db_kanggotan2.senders
SET hijri_year = (EXTRACT(YEAR FROM (created_at AT TIME ZONE 'Asia/Jakarta'))::INTEGER - 579)::SMALLINT
WHERE hijri_year IS NULL;

ALTER TABLE db_kanggotan2.senders
  ALTER COLUMN hijri_year SET NOT NULL;

ALTER TABLE db_kanggotan2.senders
  DROP CONSTRAINT IF EXISTS senders_hijri_year_check;

ALTER TABLE db_kanggotan2.senders
  ADD CONSTRAINT senders_hijri_year_check
  CHECK (hijri_year BETWEEN 1400 AND 1600);

CREATE INDEX IF NOT EXISTS idx_senders_hijri_year_created
  ON db_kanggotan2.senders (hijri_year, created_at DESC, id DESC);

-- Trigger pengaman: isi otomatis hijri_year jika ada insert lama yang belum mengirim hijri_year
CREATE OR REPLACE FUNCTION db_kanggotan2.ensure_sender_hijri_year()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.hijri_year IS NULL THEN
    SELECT hs.hijri_year
    INTO NEW.hijri_year
    FROM db_kanggotan2.haul_settings hs
    WHERE hs.is_open = true
    ORDER BY hs.hijri_year DESC
    LIMIT 1;
  END IF;

  IF NEW.hijri_year IS NULL THEN
    NEW.hijri_year := (EXTRACT(YEAR FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'Asia/Jakarta'))::INTEGER - 579)::SMALLINT;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_senders_ensure_hijri_year ON db_kanggotan2.senders;
CREATE TRIGGER trg_senders_ensure_hijri_year
  BEFORE INSERT ON db_kanggotan2.senders
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.ensure_sender_hijri_year();


-- ============================================================================
-- 2. TABEL db_kanggotan2.haul_settings -> jadikan hijri_year sebagai Primary Key
-- ============================================================================
ALTER TABLE db_kanggotan2.haul_settings
  ADD COLUMN IF NOT EXISTS hijri_year SMALLINT;

ALTER TABLE db_kanggotan2.haul_settings
  ADD COLUMN IF NOT EXISTS display_label TEXT NOT NULL DEFAULT '';

-- Backfill hijri_year dari kolom year eksisting
UPDATE db_kanggotan2.haul_settings
SET
  hijri_year = CASE
    WHEN year >= 2000 THEN (year - 579)::SMALLINT
    ELSE year::SMALLINT
  END,
  display_label = CASE
    WHEN TRIM(COALESCE(display_label, '')) <> '' THEN display_label
    WHEN year >= 2000 THEN ((year - 579)::TEXT || ' H (' || year::TEXT || ')')
    ELSE (year::TEXT || ' H')
  END
WHERE hijri_year IS NULL;

ALTER TABLE db_kanggotan2.haul_settings
  ALTER COLUMN hijri_year SET NOT NULL;

-- Lepas PK lama (year) terlebih dahulu sebelum mengubah kolom year jadi nullable
ALTER TABLE db_kanggotan2.haul_settings
  DROP CONSTRAINT IF EXISTS haul_settings_pkey;

-- Izinkan kolom year (Masehi) bernilai NULL atau duplikat (mis. 2027 dipakai 1448 H & 1449 H)
ALTER TABLE db_kanggotan2.haul_settings
  ALTER COLUMN year DROP NOT NULL;

ALTER TABLE db_kanggotan2.haul_settings
  ADD CONSTRAINT haul_settings_pkey PRIMARY KEY (hijri_year);

ALTER TABLE db_kanggotan2.haul_settings
  DROP CONSTRAINT IF EXISTS haul_settings_hijri_year_check;

ALTER TABLE db_kanggotan2.haul_settings
  ADD CONSTRAINT haul_settings_hijri_year_check
  CHECK (hijri_year BETWEEN 1400 AND 1600);

-- Pastikan periode 1447 H (2026) tersedia sebagai baseline bila tabel masih kosong
INSERT INTO db_kanggotan2.haul_settings (
  hijri_year,
  year,
  display_label,
  price_per_arwah,
  is_open,
  allow_qris,
  allow_cash_booking,
  qris_expiry_minutes,
  max_pending_cash_per_phone,
  qris_amount_strategy
)
VALUES (
  1447,
  2026,
  '1447 H (2026)',
  5000,
  false,
  true,
  true,
  30,
  2,
  'smart_plus'
)
ON CONFLICT (hijri_year) DO NOTHING;


-- ============================================================================
-- 3. TABEL db_kanggotan2.haul_orders -> tambah kolom hijri_year
-- ============================================================================
ALTER TABLE db_kanggotan2.haul_orders
  ADD COLUMN IF NOT EXISTS hijri_year SMALLINT;

UPDATE db_kanggotan2.haul_orders
SET hijri_year = CASE
  WHEN year >= 2000 THEN (year - 579)::SMALLINT
  ELSE year::SMALLINT
END
WHERE hijri_year IS NULL;

ALTER TABLE db_kanggotan2.haul_orders
  ALTER COLUMN hijri_year SET NOT NULL;

ALTER TABLE db_kanggotan2.haul_orders
  DROP CONSTRAINT IF EXISTS haul_orders_hijri_year_check;

ALTER TABLE db_kanggotan2.haul_orders
  ADD CONSTRAINT haul_orders_hijri_year_check
  CHECK (hijri_year BETWEEN 1400 AND 1600);

CREATE INDEX IF NOT EXISTS idx_haul_orders_hijri_status_created
  ON db_kanggotan2.haul_orders (hijri_year, payment_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_haul_orders_hijri_method_status
  ON db_kanggotan2.haul_orders (hijri_year, payment_method, payment_status);

CREATE INDEX IF NOT EXISTS idx_haul_orders_phone_hijri
  ON db_kanggotan2.haul_orders (sender_phone, hijri_year, created_at DESC);

-- Trigger pengaman: isi otomatis hijri_year dari kolom year jika aplikasi belum di-update
CREATE OR REPLACE FUNCTION db_kanggotan2.ensure_haul_order_hijri_year()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.hijri_year IS NULL AND NEW.year IS NOT NULL THEN
    NEW.hijri_year := CASE
      WHEN NEW.year >= 2000 THEN (NEW.year - 579)::SMALLINT
      ELSE NEW.year::SMALLINT
    END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_haul_orders_ensure_hijri_year ON db_kanggotan2.haul_orders;
CREATE TRIGGER trg_haul_orders_ensure_hijri_year
  BEFORE INSERT ON db_kanggotan2.haul_orders
  FOR EACH ROW EXECUTE FUNCTION db_kanggotan2.ensure_haul_order_hijri_year();


-- ============================================================================
-- 4. RPC: get_senders_with_arwahs -> filter berdasarkan hijri_year
--    (Backward-compatible: jika target_year >= 2000 otomatis dikonversi ke Hijriah)
-- ============================================================================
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
  v_hijri_year SMALLINT := CASE
    WHEN target_year >= 2000 THEN (target_year - 579)::SMALLINT
    ELSE target_year::SMALLINT
  END;
  v_search TEXT := TRIM(COALESCE(search_term, ''));
  v_total INTEGER;
  v_data JSONB;
BEGIN
  WITH filtered_senders AS (
    SELECT s.id, s.name, s.address, s.created_at
    FROM db_kanggotan2.senders s
    WHERE s.hijri_year = v_hijri_year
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


-- ============================================================================
-- 5. RPC: get_haul_counts_by_hijri_year -> hitung pengirim & arwah per hijri_year
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_haul_counts_by_hijri_year(
  p_hijri_year INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_hijri_year SMALLINT := CASE
    WHEN p_hijri_year >= 2000 THEN (p_hijri_year - 579)::SMALLINT
    ELSE p_hijri_year::SMALLINT
  END;
  v_senders INTEGER := 0;
  v_arwahs INTEGER := 0;
BEGIN
  SELECT COUNT(*)::INTEGER
  INTO v_senders
  FROM db_kanggotan2.senders s
  WHERE s.hijri_year = v_hijri_year;

  SELECT COUNT(*)::INTEGER
  INTO v_arwahs
  FROM db_kanggotan2.arwahs a
  JOIN db_kanggotan2.senders s ON s.id = a.sender_id
  WHERE s.hijri_year = v_hijri_year;

  RETURN jsonb_build_object(
    'hijri_year', v_hijri_year,
    'senders_count', COALESCE(v_senders, 0),
    'arwahs_count', COALESCE(v_arwahs, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_haul_counts_by_hijri_year(INTEGER)
  TO anon, authenticated, service_role;


-- ============================================================================
-- 6. RPC: insert_sender_with_arwahs -> simpan hijri_year (default periode aktif)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.insert_sender_with_arwahs(
  p_name TEXT,
  p_address TEXT,
  p_arwahs JSONB,
  p_hijri_year SMALLINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_hijri_year SMALLINT;
  v_sender_id BIGINT;
BEGIN
  v_hijri_year := p_hijri_year;

  IF v_hijri_year IS NULL THEN
    SELECT hs.hijri_year
    INTO v_hijri_year
    FROM db_kanggotan2.haul_settings hs
    WHERE hs.is_open = true
    ORDER BY hs.hijri_year DESC
    LIMIT 1;
  END IF;

  IF v_hijri_year IS NULL THEN
    SELECT MAX(hs.hijri_year)
    INTO v_hijri_year
    FROM db_kanggotan2.haul_settings hs;
  END IF;

  IF v_hijri_year IS NULL THEN
    v_hijri_year := (EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::INTEGER - 579)::SMALLINT;
  END IF;

  INSERT INTO db_kanggotan2.senders (name, address, hijri_year)
  VALUES (TRIM(p_name), TRIM(COALESCE(p_address, '')), v_hijri_year)
  RETURNING id INTO v_sender_id;

  INSERT INTO db_kanggotan2.arwahs (sender_id, arwah_name, arwah_address)
  SELECT
    v_sender_id,
    TRIM(elem->>'arwah_name'),
    TRIM(COALESCE(elem->>'arwah_address', ''))
  FROM jsonb_array_elements(COALESCE(p_arwahs, '[]'::jsonb)) AS elem
  WHERE TRIM(COALESCE(elem->>'arwah_name', '')) <> '';

  RETURN jsonb_build_object(
    'success', true,
    'sender_id', v_sender_id,
    'hijri_year', v_hijri_year
  );
END;
$$;

-- Hapus overload lama (3 parameter) agar tidak ambigu saat dipanggil dengan 3 argumen
DROP FUNCTION IF EXISTS public.insert_sender_with_arwahs(TEXT, TEXT, JSONB);

GRANT EXECUTE ON FUNCTION public.insert_sender_with_arwahs(TEXT, TEXT, JSONB, SMALLINT)
  TO authenticated, service_role;


-- ============================================================================
-- 7. RPC: promote_haul_order -> salin hijri_year dari haul_orders ke senders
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
  SELECT *
  INTO v_order
  FROM db_kanggotan2.haul_orders
  WHERE order_code = p_order_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan dengan kode % tidak ditemukan.', p_order_code;
  END IF;

  IF v_order.promoted_sender_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'already_promoted', true,
      'order_code', v_order.order_code,
      'sender_id', v_order.promoted_sender_id,
      'hijri_year', v_order.hijri_year,
      'payment_status', v_order.payment_status
    );
  END IF;

  IF v_order.payment_status = 'cancelled' THEN
    RAISE EXCEPTION 'Pesanan % sudah dibatalkan dan tidak dapat disahkan.', p_order_code;
  END IF;

  INSERT INTO db_kanggotan2.senders (name, phone, address, hijri_year)
  VALUES (
    TRIM(v_order.sender_name),
    TRIM(v_order.sender_phone),
    TRIM(COALESCE(v_order.sender_address, '')),
    v_order.hijri_year
  )
  RETURNING id INTO v_sender_id;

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
    'hijri_year', v_order.hijri_year,
    'arwah_count', v_inserted_arwahs,
    'payment_status', 'paid'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.promote_haul_order(TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.promote_haul_order(TEXT, TEXT, TIMESTAMPTZ, TEXT, TEXT) TO authenticated, service_role;

COMMIT;
