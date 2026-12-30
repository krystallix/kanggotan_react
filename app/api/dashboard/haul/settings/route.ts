import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  getActiveHaulHijriYear,
  getHaulSettingsForYear,
  requireDashboardUser,
  requireSuperAdminUser,
} from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"
import {
  formatHijriYear,
  getCurrentHijriYear,
  haulSettingsUpdateSchema,
  normalizeToHijriYear,
  normalizeWhatsapp,
} from "@/types/haul-order"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const sp = request.nextUrl.searchParams
  const rawYear = sp.get("hijri") ?? sp.get("year")
  const hijriYear = rawYear
    ? normalizeToHijriYear(rawYear)
    : await getActiveHaulHijriYear()

  const { settings, fromDb } = await getHaulSettingsForYear(hijriYear)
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
    const rawBody = (await request.json()) as Record<string, unknown>
    const normalizedBody = {
      ...rawBody,
      hijri_year: normalizeToHijriYear(
        (rawBody.hijri_year ?? rawBody.year) as number | string | undefined
      ),
    }
    const parsed = haulSettingsUpdateSchema.safeParse(normalizedBody)
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Input pengaturan tidak valid.",
        },
        { status: 400 }
      )
    }

    const v = parsed.data
    const currentHijri = getCurrentHijriYear()

    // Pendaftaran mandiri hanya boleh dibuka untuk tahun berjalan / terbaru (tidak boleh tahun lalu)
    if (v.is_open && v.hijri_year < currentHijri) {
      return NextResponse.json(
        {
          error: `Pendaftaran mandiri tidak dapat dibuka untuk tahun lalu (${formatHijriYear(v.hijri_year)}). Hanya berlaku untuk ${formatHijriYear(currentHijri)} atau terbaru.`,
        },
        { status: 400 }
      )
    }

    const normalizedWa =
      normalizeWhatsapp(v.panitia_whatsapp) || v.panitia_whatsapp.replace(/\D/g, "")

    // Pastikan maksimal hanya 1 tahun yang berstatus is_open = true di seluruh database
    if (v.is_open) {
      await auth.admin
        .schema("db_kanggotan2")
        .from("haul_settings")
        .update({ is_open: false })
        .neq("hijri_year", v.hijri_year)
        .eq("is_open", true)
    }

    const payload = {
      hijri_year: v.hijri_year,
      year: new Date().getFullYear(),
      display_label: v.display_label?.trim() || formatHijriYear(v.hijri_year),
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
      .upsert(payload, { onConflict: "hijri_year" })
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
        .eq("hijri_year", v.hijri_year)
        .eq("payment_method", "cash_panitia")
        .eq("payment_status", "pending")
    }

    revalidatePath("/haul-massal")
    revalidatePath("/haul-massal/daftar")
    revalidatePath("/dashboard/haul/pesanan")

    await logActivityServer({
      actorId: auth.user.id,
      actorName: auth.displayName,
      actorEmail: auth.user.email,
      module: "haul",
      action: "update",
      targetLabel: `Pengaturan Haul ${formatHijriYear(v.hijri_year)}`,
      changes: {
        is_open: v.is_open,
        price_per_arwah: v.price_per_arwah,
        allow_qris: v.allow_qris,
        allow_cash_booking: v.allow_cash_booking,
      },
    })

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
