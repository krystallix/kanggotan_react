import crypto from "crypto"
import { after, NextResponse } from "next/server"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import {
  buildDefaultHaulSettings,
  formatHijriYear,
  getCurrentHijriYear,
  maskWhatsapp,
  MIN_HAUL_HIJRI_YEAR,
  normalizeToHijriYear,
  type HaulOrder,
  type HaulOrderItem,
  type HaulOrderPublicDetail,
  type HaulOrderPublicSummary,
  type HaulSettings,
} from "@/types/haul-order"
import { checkRisewiseTransaction, isRisewiseConfigured } from "@/lib/haul/risewise"
import { sendHaulOrderPaidWhatsapp } from "@/lib/haul/whatsapp"

export function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server")
  }
  return createSupabaseAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function requireDashboardUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    }
  }

  const admin = getAdminSupabase()
  const { data: roleRow } = await admin
    .schema("db_kanggotan2")
    .from("user_roles")
    .select("role, is_active, full_name")
    .eq("user_id", user.id)
    .maybeSingle()

  if (!roleRow) {
    return {
      error: NextResponse.json(
        { error: "Akun Anda tidak terdaftar sebagai pengurus RISMA Kanggotan." },
        { status: 403 }
      ),
    }
  }

  if (!roleRow.is_active) {
    return {
      error: NextResponse.json(
        { error: "Akun pengurus dinonaktifkan." },
        { status: 403 }
      ),
    }
  }

  const role = roleRow.role
  const isSuperAdmin = Boolean(roleRow.is_active && roleRow.role === "superadmin")

  return {
    user,
    role,
    isSuperAdmin,
    displayName: roleRow?.full_name || user.email || "Panitia",
    admin,
  }
}

export async function requireSuperAdminUser() {
  const check = await requireDashboardUser()
  if (check.error) return check
  if (!check.isSuperAdmin) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: pengaturan Haul hanya dapat diubah oleh Super Admin." },
        { status: 403 }
      ),
    }
  }
  return check
}

export async function getActiveHaulHijriYear(): Promise<number> {
  // Selalu gunakan tahun Hijriah berjalan (tidak pernah melompat ke tahun depan sebelum waktunya)
  return getCurrentHijriYear()
}

export async function getAvailableHaulHijriYears(): Promise<number[]> {
  const currentHijri = getCurrentHijriYear()
  const yearSet = new Set<number>([currentHijri])

  try {
    const admin = getAdminSupabase()
    const [sendersMinRes, ordersRes, settingsRes] = await Promise.all([
      admin
        .schema("db_kanggotan2")
        .from("senders")
        .select("hijri_year")
        .lte("hijri_year", currentHijri)
        .order("hijri_year", { ascending: true })
        .limit(1)
        .maybeSingle(),
      admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .select("hijri_year")
        .lte("hijri_year", currentHijri)
        .limit(1000),
      admin
        .schema("db_kanggotan2")
        .from("haul_settings")
        .select("hijri_year")
        .lte("hijri_year", currentHijri)
        .limit(50),
    ])

    // Jika ada arsip senders lama, tampilkan rentang dari tahun data terlama hingga tahun berjalan
    const minSenderYear = Number(sendersMinRes.data?.hijri_year)
    if (
      Number.isInteger(minSenderYear) &&
      minSenderYear >= 1400 &&
      minSenderYear <= currentHijri
    ) {
      for (let y = minSenderYear; y <= currentHijri; y++) {
        yearSet.add(y)
      }
    }

    for (const row of ordersRes.data || []) {
      const y = Number(row.hijri_year)
      if (Number.isInteger(y) && y >= 1400 && y <= currentHijri) {
        yearSet.add(y)
      }
    }

    for (const row of settingsRes.data || []) {
      const y = Number(row.hijri_year)
      if (Number.isInteger(y) && y >= 1400 && y <= currentHijri) {
        yearSet.add(y)
      }
    }
  } catch {
    // Fallback minimal: tahun Hijriah berjalan hingga MIN_HAUL_HIJRI_YEAR
    for (let y = currentHijri; y >= MIN_HAUL_HIJRI_YEAR; y--) {
      yearSet.add(y)
    }
  }

  return Array.from(yearSet).sort((a, b) => b - a)
}

export async function getHaulSettingsForYear(
  yearOrHijri?: number
): Promise<{ settings: HaulSettings; fromDb: boolean }> {
  const hijriYear =
    yearOrHijri != null
      ? normalizeToHijriYear(yearOrHijri)
      : await getActiveHaulHijriYear()

  try {
    const admin = getAdminSupabase()
    const { data, error } = await admin
      .schema("db_kanggotan2")
      .from("haul_settings")
      .select("*")
      .eq("hijri_year", hijriYear)
      .maybeSingle()

    if (error || !data) {
      return { settings: buildDefaultHaulSettings(hijriYear), fromDb: false }
    }

    return {
      settings: {
        ...buildDefaultHaulSettings(hijriYear),
        ...data,
        hijri_year: Number(data.hijri_year),
        year: data.year != null ? Number(data.year) : null,
        display_label:
          typeof data.display_label === "string" && data.display_label.trim()
            ? data.display_label.trim()
            : formatHijriYear(Number(data.hijri_year)),
        price_per_arwah: Number(data.price_per_arwah),
        qris_expiry_minutes: Number(data.qris_expiry_minutes),
        max_pending_cash_per_phone: Number(data.max_pending_cash_per_phone ?? 2),
      } as HaulSettings,
      fromDb: true,
    }
  } catch {
    return { settings: buildDefaultHaulSettings(hijriYear), fromDb: false }
  }
}

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

export function generateOrderCode(year: number): string {
  const yy = String(year).slice(-2)
  const bytes = crypto.randomBytes(5)
  let suffix = ""
  for (let i = 0; i < 5; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  }
  return `HL${yy}-${suffix}`
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim()
  return request.headers.get("x-real-ip")?.trim() || "unknown"
}

const rateLimitBuckets = globalThis as unknown as {
  __haulRateLimits?: Map<string, number[]>
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  if (!rateLimitBuckets.__haulRateLimits) {
    rateLimitBuckets.__haulRateLimits = new Map()
  }
  const map = rateLimitBuckets.__haulRateLimits
  const now = Date.now()
  const timestamps = (map.get(key) ?? []).filter((ts) => now - ts < windowMs)

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
    map.set(key, timestamps)
    return { allowed: false, retryAfterSec }
  }

  timestamps.push(now)
  map.set(key, timestamps)

  // Opportunistic cleanup to keep map bounded
  if (map.size > 5000) {
    for (const [k, v] of map.entries()) {
      if (v.length === 0 || now - v[v.length - 1] >= windowMs) {
        map.delete(k)
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 }
}

export async function promoteHaulOrderServer(params: {
  orderCode: string
  verifiedBy: string
  paidAt?: string | null
  payerName?: string | null
  mutationId?: string | null
}) {
  const admin = getAdminSupabase()
  const { data, error } = await admin.rpc("promote_haul_order", {
    p_order_code: params.orderCode,
    p_verified_by: params.verifiedBy,
    p_paid_at: params.paidAt || new Date().toISOString(),
    p_payer_name: params.payerName ?? null,
    p_mutation_id: params.mutationId ?? null,
  })

  if (error) {
    throw new Error(error.message)
  }

  const result = data as {
    already_promoted: boolean
    order_code: string
    sender_id: number
    arwah_count?: number
    payment_status: string
  }

  // Kirim notifikasi WA HANYA saat pembayaran baru sukses & arwah resmi masuk tabel asli
  // (already_promoted === false menjamin tidak pernah dobel kirim meski webhook & polling bersamaan)
  if (
    result &&
    !result.already_promoted &&
    result.payment_status === "paid" &&
    Boolean(result.sender_id) &&
    (result.arwah_count ?? 0) > 0
  ) {
    const orderCode = result.order_code
    const sendNotificationTask = async () => {
      try {
        const promotedOrder = await fetchOrderWithItemsByCode(orderCode)
        if (promotedOrder) {
          await sendHaulOrderPaidWhatsapp(promotedOrder)
        }
      } catch (err) {
        console.error(
          `[promoteHaulOrderServer] Error saat memicu notifikasi WA untuk ${orderCode}:`,
          err
        )
      }
    }

    try {
      after(sendNotificationTask)
    } catch {
      // Fallback jika dipanggil di luar Next.js request scope
      void sendNotificationTask()
    }
  }

  return result
}

export async function fetchOrderWithItemsByCode(
  orderCode: string
): Promise<(HaulOrder & { items: HaulOrderItem[] }) | null> {
  const admin = getAdminSupabase()
  const { data: order, error } = await admin
    .schema("db_kanggotan2")
    .from("haul_orders")
    .select("*")
    .eq("order_code", orderCode.trim().toUpperCase())
    .maybeSingle()

  if (error || !order) return null

  const { data: items } = await admin
    .schema("db_kanggotan2")
    .from("haul_order_items")
    .select("*")
    .eq("order_id", order.id)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })

  return {
    ...(order as HaulOrder),
    items: (items || []) as HaulOrderItem[],
  }
}

export function toPublicOrderSummary(order: HaulOrder): HaulOrderPublicSummary {
  const hijriYear = normalizeToHijriYear(order.hijri_year ?? order.year)
  return {
    order_code: order.order_code,
    hijri_year: hijriYear,
    year: order.year ?? null,
    sender_name: order.sender_name,
    sender_address: order.sender_address,
    sender_phone_masked: maskWhatsapp(order.sender_phone),
    arwah_count: order.arwah_count,
    subtotal: order.subtotal,
    unique_code: order.unique_code,
    total_amount: order.total_amount,
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    needs_manual_review: Boolean(order.needs_manual_review),
    expires_at: order.expires_at,
    paid_at: order.paid_at,
    created_at: order.created_at,
  }
}

export function toPublicOrderDetail(
  order: HaulOrder & { items: HaulOrderItem[] },
  settings: HaulSettings
): HaulOrderPublicDetail {
  return {
    ...toPublicOrderSummary(order),
    price_per_arwah: order.price_per_arwah,
    gateway_dynamic_qris:
      order.payment_status === "pending" ? order.gateway_dynamic_qris : null,
    gateway_payer_name: order.gateway_payer_name,
    promoted_sender_id: order.promoted_sender_id,
    items: order.items.map((item) => ({
      id: item.id,
      arwah_name: item.arwah_name,
      arwah_address: item.arwah_address,
      sort_order: item.sort_order,
    })),
    panitia_whatsapp: settings.panitia_whatsapp,
    allow_switch_to_qris:
      order.payment_method === "cash_panitia" &&
      order.payment_status === "pending" &&
      settings.allow_qris &&
      isRisewiseConfigured(),
  }
}

/**
 * Syncs a QRIS order against risewise-services (used by active polling,
 * "Saya Sudah Bayar", and dashboard re-check). Automatically promotes to
 * senders & arwahs if Risewise confirms payment.
 */
export async function syncOrderStatusWithRisewise(
  order: HaulOrder & { items: HaulOrderItem[] }
): Promise<{
  order: HaulOrder & { items: HaulOrderItem[] }
  promoted: boolean
}> {
  if (
    order.payment_method !== "qris" ||
    !order.gateway_trx_id ||
    order.payment_status === "paid" ||
    order.payment_status === "cancelled"
  ) {
    return { order, promoted: false }
  }

  if (!isRisewiseConfigured()) {
    return { order, promoted: false }
  }

  const checkRes = await checkRisewiseTransaction(order.gateway_trx_id)
  const trx = checkRes.transaction
  const admin = getAdminSupabase()

  if (trx.status === "paid") {
    await promoteHaulOrderServer({
      orderCode: order.order_code,
      verifiedBy: trx.confirmedBy || "auto-reconcile",
      paidAt: trx.paidAt,
      payerName: trx.payerName,
      mutationId: trx.matchedMutationId,
    })
    const refreshed = await fetchOrderWithItemsByCode(order.order_code)
    return { order: refreshed ?? order, promoted: true }
  }

  if (trx.status === "expired" && order.payment_status === "pending") {
    await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .update({
        payment_status: "expired",
        needs_manual_review: false,
      })
      .eq("id", order.id)
      .eq("payment_status", "pending")
    const refreshed = await fetchOrderWithItemsByCode(order.order_code)
    return { order: refreshed ?? order, promoted: false }
  }

  if (
    Boolean(trx.needsManualReview) !== Boolean(order.needs_manual_review) &&
    order.payment_status === "pending"
  ) {
    await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .update({ needs_manual_review: Boolean(trx.needsManualReview) })
      .eq("id", order.id)
      .eq("payment_status", "pending")
    const refreshed = await fetchOrderWithItemsByCode(order.order_code)
    return { order: refreshed ?? order, promoted: false }
  }

  return { order, promoted: false }
}

/**
 * Lazily marks an overdue pending order as expired if its expires_at has passed.
 */
export async function expireOrderIfOverdue(
  order: HaulOrder & { items: HaulOrderItem[] }
): Promise<HaulOrder & { items: HaulOrderItem[] }> {
  if (order.payment_status !== "pending") return order
  if (new Date(order.expires_at).getTime() > Date.now()) return order

  const admin = getAdminSupabase()
  await admin
    .schema("db_kanggotan2")
    .from("haul_orders")
    .update({ payment_status: "expired", needs_manual_review: false })
    .eq("id", order.id)
    .eq("payment_status", "pending")

  return {
    ...order,
    payment_status: "expired",
    needs_manual_review: false,
  }
}
