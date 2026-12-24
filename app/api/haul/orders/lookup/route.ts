import { NextRequest, NextResponse } from "next/server"
import {
  checkRateLimit,
  getAdminSupabase,
  getClientIp,
  toPublicOrderSummary,
} from "@/lib/haul/server"
import { normalizeWhatsapp, type HaulOrder } from "@/types/haul-order"

export const dynamic = "force-dynamic"

const ORDER_CODE_REGEX = /^HL\d{2}-[A-Z0-9]{4,8}$/i

/**
 * Tracking pesanan oleh warga:
 * - Kode pesanan (mis. HL26-8F2K) -> exact match 1 pesanan
 * - Nomor WA lengkap (min. 10 digit, exact match) -> seluruh daftar pesanan milik No. WA tsb
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request)
  const rate = checkRateLimit(`order-lookup:${ip}`, 20, 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak pencarian. Coba lagi dalam ${rate.retryAfterSec} detik.`,
      },
      { status: 429 }
    )
  }

  const rawQuery = (request.nextUrl.searchParams.get("query") || "").trim()
  const codesParam = (request.nextUrl.searchParams.get("codes") || "").trim()

  const admin = getAdminSupabase()

  // Mode 1: Batch lookup untuk "Pesanan Terakhir di HP Ini" (dari localStorage)
  if (codesParam) {
    const codes = codesParam
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter((c) => ORDER_CODE_REGEX.test(c))
      .slice(0, 10)

    if (codes.length === 0) {
      return NextResponse.json({ orders: [], mode: "recent" })
    }

    const { data } = await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .select("*")
      .in("order_code", codes)
      .order("created_at", { ascending: false })

    const orders = ((data || []) as HaulOrder[]).map(toPublicOrderSummary)
    return NextResponse.json({ orders, mode: "recent" })
  }

  if (!rawQuery) {
    return NextResponse.json(
      { error: "Masukkan Kode Pesanan atau Nomor WhatsApp lengkap." },
      { status: 400 }
    )
  }

  // Mode 2: Pencarian berdasarkan Kode Pesanan
  if (ORDER_CODE_REGEX.test(rawQuery)) {
    const code = rawQuery.toUpperCase()
    const { data } = await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .select("*")
      .eq("order_code", code)
      .maybeSingle()

    const orders = data ? [toPublicOrderSummary(data as HaulOrder)] : []
    return NextResponse.json({ orders, mode: "code" })
  }

  // Mode 3: Pencarian berdasarkan Nomor WhatsApp lengkap (WAJIB exact match min 10 digit)
  const normalizedPhone = normalizeWhatsapp(rawQuery)
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return NextResponse.json(
      {
        error:
          "Masukkan Kode Pesanan yang valid (contoh: HL26-8F2K) atau Nomor WhatsApp lengkap minimal 10 digit (contoh: 081234567890).",
      },
      { status: 400 }
    )
  }

  // Update status expired yang sudah lewat tenggat untuk nomor ini sebelum tampil
  await admin
    .schema("db_kanggotan2")
    .from("haul_orders")
    .update({ payment_status: "expired", needs_manual_review: false })
    .eq("sender_phone", normalizedPhone)
    .eq("payment_status", "pending")
    .lte("expires_at", new Date().toISOString())

  const { data, error } = await admin
    .schema("db_kanggotan2")
    .from("haul_orders")
    .select("*")
    .eq("sender_phone", normalizedPhone)
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json(
      { error: "Gagal mengambil riwayat pesanan." },
      { status: 500 }
    )
  }

  const orders = ((data || []) as HaulOrder[]).map(toPublicOrderSummary)
  return NextResponse.json({ orders, mode: "phone" })
}
