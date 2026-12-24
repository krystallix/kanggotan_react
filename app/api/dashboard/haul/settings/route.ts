import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  getHaulSettingsForYear,
  requireDashboardUser,
  requireSuperAdminUser,
} from "@/lib/haul/server"
import {
  haulSettingsUpdateSchema,
  normalizeWhatsapp,
} from "@/types/haul-order"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const yearParam = Number(request.nextUrl.searchParams.get("year"))
  const year =
    Number.isInteger(yearParam) && yearParam >= 2018 && yearParam <= 2100
      ? yearParam
      : new Date().getFullYear()

  const { settings, fromDb } = await getHaulSettingsForYear(year)
  return NextResponse.json({
    settings,
    fromDb,
    isSuperAdmin: auth.isSuperAdmin,
  })
}

export async function PUT(request: NextRequest) {
  // Khusus Super Admin
  const auth = await requireSuperAdminUser()
  if (auth.error) return auth.error

  try {
    const rawBody = await request.json()
    const parsed = haulSettingsUpdateSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Input pengaturan tidak valid.",
        },
        { status: 400 }
      )
    }

    const v = parsed.data
    const normalizedWa =
      normalizeWhatsapp(v.panitia_whatsapp) || v.panitia_whatsapp.replace(/\D/g, "")

    const payload = {
      year: v.year,
      price_per_arwah: v.price_per_arwah,
      is_open: v.is_open,
      open_at: v.open_at || null,
      close_at: v.close_at || null,
      allow_qris: v.allow_qris,
      allow_cash_booking: v.allow_cash_booking,
      qris_expiry_minutes: v.qris_expiry_minutes,
      cash_deadline_at: v.cash_deadline_at || null,
      max_pending_cash_per_phone: v.max_pending_cash_per_phone,
      qris_amount_strategy: v.qris_amount_strategy,
      panitia_whatsapp: normalizedWa,
      announcement: v.announcement.trim(),
    }

    const { data, error } = await auth.admin
      .schema("db_kanggotan2")
      .from("haul_settings")
      .upsert(payload, { onConflict: "year" })
      .select("*")
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    // Jika cash_deadline_at diperbarui ke masa depan, sinkronkan expires_at untuk booking tunai pending
    // agar seluruh booking tunai aktif mengikuti batas tanggal & jam terbaru.
    if (payload.cash_deadline_at) {
      await auth.admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .update({ expires_at: payload.cash_deadline_at })
        .eq("year", v.year)
        .eq("payment_method", "cash_panitia")
        .eq("payment_status", "pending")
    }

    revalidatePath("/haul-massal")
    revalidatePath("/haul-massal/daftar")
    revalidatePath("/dashboard/haul/pesanan")

    return NextResponse.json({ success: true, settings: data })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menyimpan pengaturan Haul.",
      },
      { status: 500 }
    )
  }
}
