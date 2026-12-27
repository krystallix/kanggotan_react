import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  checkRateLimit,
  generateOrderCode,
  getActiveHaulHijriYear,
  getAdminSupabase,
  getClientIp,
  getHaulSettingsForYear,
} from "@/lib/haul/server"
import {
  createRisewiseDynamicQris,
  isRisewiseConfigured,
} from "@/lib/haul/risewise"
import {
  createHaulOrderSchema,
  formatDateTimeWib,
  isCashBookingOpen,
  isRegistrationOpen,
  normalizeWhatsapp,
} from "@/types/haul-order"
import { SITE_URL } from "@/lib/site"

export const dynamic = "force-dynamic"

const cap = (str: string) =>
  str
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b(\w)/g, (m) => m.toUpperCase())

export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const rate = checkRateLimit(`create-order:${ip}`, 10, 10 * 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan pendaftaran. Silakan tunggu ${rate.retryAfterSec} detik.`,
      },
      { status: 429 }
    )
  }

  try {
    const rawBody = await request.json()
    const parsed = createHaulOrderSchema.safeParse(rawBody)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      return NextResponse.json(
        {
          error: firstIssue?.message || "Data pendaftaran tidak lengkap atau tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      )
    }

    const input = parsed.data
    const hijriYear = await getActiveHaulHijriYear()
    const masehiYear = new Date().getFullYear()
    const { settings, fromDb } = await getHaulSettingsForYear(hijriYear)

    if (!fromDb) {
      return NextResponse.json(
        {
          error:
            "Konfigurasi Haul Mandiri belum diaktifkan. Jalankan migrasi sql-haul-mandiri.md terlebih dahulu.",
        },
        { status: 503 }
      )
    }

    if (!isRegistrationOpen(settings)) {
      return NextResponse.json(
        { error: "Pendaftaran mandiri Haul Massal sedang ditutup." },
        { status: 403 }
      )
    }

    if (input.paymentMethod === "qris") {
      if (!settings.allow_qris || !isRisewiseConfigured()) {
        return NextResponse.json(
          { error: "Pembayaran QRIS otomatis sedang tidak tersedia." },
          { status: 400 }
        )
      }
    } else if (!isCashBookingOpen(settings)) {
      const deadlineText = settings.cash_deadline_at
        ? ` (batas akhir ${formatDateTimeWib(settings.cash_deadline_at)})`
        : ""
      return NextResponse.json(
        { error: `Metode bayar tunai ke panitia sudah ditutup${deadlineText}.` },
        { status: 400 }
      )
    }

    const normalizedPhone = normalizeWhatsapp(input.senderPhone)
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: "Nomor WhatsApp tidak valid." },
        { status: 400 }
      )
    }

    const admin = getAdminSupabase()

    // Anti-spam: untuk booking tunai, batasi jumlah booking yang MASIH PENDING (belum dibayar) per No. WA.
    // Yang sudah paid / expired tidak dihitung — 1 No. WA bebas mendaftar berkali-kali.
    if (input.paymentMethod === "cash_panitia") {
      // Bersihkan dulu order pending milik nomor ini yang sudah lewat batas waktu
      await admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .update({ payment_status: "expired", needs_manual_review: false })
        .eq("sender_phone", normalizedPhone)
        .eq("payment_method", "cash_panitia")
        .eq("payment_status", "pending")
        .lte("expires_at", new Date().toISOString())

      const { count: activeCashCount } = await admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .select("*", { count: "exact", head: true })
        .eq("sender_phone", normalizedPhone)
        .eq("payment_method", "cash_panitia")
        .eq("payment_status", "pending")

      if ((activeCashCount ?? 0) >= settings.max_pending_cash_per_phone) {
        return NextResponse.json(
          {
            error: `Nomor WhatsApp ini masih memiliki ${activeCashCount} booking tunai yang belum dibayar (maksimal ${settings.max_pending_cash_per_phone}). Selesaikan pembayaran sebelumnya terlebih dahulu, atau gunakan QRIS.`,
          },
          { status: 429 }
        )
      }
    }

    // Hitung nominal WAJIB di server (jangan pernah percaya nominal dari frontend)
    const arwahCount = input.arwahs.length
    const pricePerArwah = settings.price_per_arwah
    const subtotal = arwahCount * pricePerArwah

    const senderName = cap(`${input.senderGreeting} ${input.senderName}`)
    const senderAddress = cap(input.senderAddress)
    const orderCode = generateOrderCode(hijriYear)

    // Tentukan batas waktu awal
    let expiresAtIso: string
    if (input.paymentMethod === "cash_panitia") {
      if (settings.cash_deadline_at) {
        expiresAtIso = new Date(settings.cash_deadline_at).toISOString()
      } else if (settings.close_at) {
        expiresAtIso = new Date(settings.close_at).toISOString()
      } else {
        expiresAtIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      }
    } else {
      expiresAtIso = new Date(
        Date.now() + settings.qris_expiry_minutes * 60 * 1000
      ).toISOString()
    }

    // Jika metode QRIS, buat transaksi dinamis ke risewise-services terlebih dahulu
    let gatewayTrxId: string | null = null
    let gatewayDynamicQris: string | null = null
    let uniqueCode = 0
    let totalAmount = subtotal

    if (input.paymentMethod === "qris") {
      const origin = request.nextUrl.origin || SITE_URL
      const qrisRes = await createRisewiseDynamicQris({
        amount: subtotal,
        externalId: orderCode,
        description: `Haul Massal ${hijriYear} H - ${senderName} (${arwahCount} arwah)`,
        amountStrategy: settings.qris_amount_strategy,
        expiryMinutes: settings.qris_expiry_minutes,
        returnUrl: `${origin}/haul-massal/pesanan/${orderCode}`,
      })
      gatewayTrxId = qrisRes.transaction.id
      gatewayDynamicQris = qrisRes.transaction.dynamicQris
      uniqueCode = qrisRes.transaction.uniqueCode
      totalAmount = qrisRes.transaction.totalAmount
      expiresAtIso = qrisRes.transaction.expiresAt
    }

    const { data: insertedOrder, error: orderErr } = await admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .insert({
        order_code: orderCode,
        hijri_year: hijriYear,
        year: masehiYear,
        sender_name: senderName,
        sender_address: senderAddress,
        sender_phone: normalizedPhone,
        arwah_count: arwahCount,
        price_per_arwah: pricePerArwah,
        subtotal,
        unique_code: uniqueCode,
        total_amount: totalAmount,
        payment_method: input.paymentMethod,
        payment_status: "pending",
        gateway_trx_id: gatewayTrxId,
        gateway_dynamic_qris: gatewayDynamicQris,
        expires_at: expiresAtIso,
      })
      .select("id, order_code")
      .single()

    if (orderErr || !insertedOrder) {
      console.error("[POST /api/haul/orders] insert order error:", orderErr)
      return NextResponse.json(
        { error: "Gagal menyimpan pesanan ke database." },
        { status: 500 }
      )
    }

    const itemsPayload = input.arwahs.map((row, idx) => ({
      order_id: insertedOrder.id,
      arwah_name: cap(`${row.greeting} ${row.name}`),
      arwah_address: cap(row.address),
      sort_order: idx + 1,
    }))

    const { error: itemsErr } = await admin
      .schema("db_kanggotan2")
      .from("haul_order_items")
      .insert(itemsPayload)

    if (itemsErr) {
      console.error("[POST /api/haul/orders] insert items error:", itemsErr)
      // Rollback header agar tidak ada order yatim tanpa arwah
      await admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .delete()
        .eq("id", insertedOrder.id)
      return NextResponse.json(
        { error: "Gagal menyimpan daftar arwah pesanan." },
        { status: 500 }
      )
    }

    revalidatePath("/dashboard/haul/pesanan")

    return NextResponse.json({
      success: true,
      orderCode: insertedOrder.order_code,
      redirectUrl: `/haul-massal/pesanan/${insertedOrder.order_code}`,
    })
  } catch (err) {
    console.error("[POST /api/haul/orders] unexpected error:", err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memproses pendaftaran.",
      },
      { status: 500 }
    )
  }
}
