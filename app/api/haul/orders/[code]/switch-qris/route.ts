import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  checkRateLimit,
  fetchOrderWithItemsByCode,
  getAdminSupabase,
  getClientIp,
  getHaulSettingsForYear,
  toPublicOrderDetail,
} from "@/lib/haul/server"
import {
  createRisewiseDynamicQris,
  isRisewiseConfigured,
} from "@/lib/haul/risewise"
import { isRegistrationOpen } from "@/types/haul-order"
import { SITE_URL } from "@/lib/site"

export const dynamic = "force-dynamic"

/**
 * Mengubah booking tunai yang masih pending menjadi pembayaran QRIS otomatis
 * tanpa perlu mengetik ulang daftar arwah.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params
  const ip = getClientIp(request)
  const rate = checkRateLimit(`switch-qris:${ip}`, 10, 5 * 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Coba beberapa saat lagi." },
      { status: 429 }
    )
  }

  const order = await fetchOrderWithItemsByCode(code)
  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    )
  }

  if (order.payment_status !== "pending") {
    return NextResponse.json(
      { error: `Pesanan sudah berstatus ${order.payment_status}.` },
      { status: 400 }
    )
  }

  if (order.payment_method !== "cash_panitia") {
    return NextResponse.json(
      { error: "Pesanan ini sudah menggunakan metode QRIS." },
      { status: 400 }
    )
  }

  const orderHijriYear = order.hijri_year ?? order.year ?? undefined
  const { settings } = await getHaulSettingsForYear(orderHijriYear)
  if (!isRegistrationOpen(settings) || !settings.allow_qris || !isRisewiseConfigured()) {
    return NextResponse.json(
      { error: "Metode QRIS otomatis sedang tidak tersedia." },
      { status: 400 }
    )
  }

  try {
    const origin = request.nextUrl.origin || SITE_URL
    const qrisRes = await createRisewiseDynamicQris({
      amount: order.subtotal,
      externalId: order.order_code,
      description: `Haul Massal ${settings.hijri_year} H - ${order.sender_name} (${order.arwah_count} arwah)`,
      amountStrategy: settings.qris_amount_strategy,
      expiryMinutes: settings.qris_expiry_minutes,
      returnUrl: `${origin}/haul-massal/pesanan/${order.order_code}`,
    })

    const admin = getAdminSupabase()
    const { data: updated, error } = await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .update({
        payment_method: "qris",
        gateway_trx_id: qrisRes.transaction.id,
        gateway_dynamic_qris: qrisRes.transaction.dynamicQris,
        unique_code: qrisRes.transaction.uniqueCode,
        total_amount: qrisRes.transaction.totalAmount,
        expires_at: qrisRes.transaction.expiresAt,
      })
      .eq("id", order.id)
      .eq("payment_status", "pending")
      .eq("payment_method", "cash_panitia")
      .select("id")

    if (error || !updated || updated.length === 0) {
      return NextResponse.json(
        { error: "Gagal mengalihkan metode bayar. Status pesanan mungkin telah berubah." },
        { status: 409 }
      )
    }

    revalidatePath("/dashboard/haul/pesanan")
    const freshOrder = await fetchOrderWithItemsByCode(order.order_code)
    return NextResponse.json({
      success: true,
      order: toPublicOrderDetail(freshOrder ?? order, settings),
    })
  } catch (err) {
    console.error("[switch-qris] error:", err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat QRIS untuk pesanan ini.",
      },
      { status: 500 }
    )
  }
}
