import { NextRequest, NextResponse } from "next/server"
import {
  getActiveHaulHijriYear,
  getAvailableHaulHijriYears,
  getHaulSettingsForYear,
  requireDashboardUser,
} from "@/lib/haul/server"
import {
  normalizeToHijriYear,
  type HaulOrder,
  type HaulOrderItem,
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

  const statusFilter = sp.get("status") || "all"
  const methodFilter = sp.get("method") || "all"
  const search = (sp.get("q") || "").trim().toLowerCase()

  try {
    // Tandai order pending yang lewat tenggat sebagai expired terlebih dahulu
    await auth.admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .update({ payment_status: "expired", needs_manual_review: false })
      .eq("hijri_year", hijriYear)
      .eq("payment_status", "pending")
      .lte("expires_at", new Date().toISOString())

    const [
      { data: ordersData, error: ordersErr },
      { settings, fromDb },
      countsRes,
      availableYears,
    ] = await Promise.all([
        auth.admin
          .schema("db_kanggotan2")
          .from("haul_orders")
          .select("*")
          .eq("hijri_year", hijriYear)
          .order("created_at", { ascending: false })
          .limit(500),
        getHaulSettingsForYear(hijriYear),
        auth.admin.rpc("get_haul_counts_by_hijri_year", {
          p_hijri_year: hijriYear,
        }),
        getAvailableHaulHijriYears(),
      ])

    if (ordersErr) {
      return NextResponse.json(
        {
          error: ordersErr.message,
          dbMissing: true,
          orders: [],
          settings,
          fromDb,
          isSuperAdmin: auth.isSuperAdmin,
        },
        { status: 200 }
      )
    }

    const allOrders = (ordersData || []) as HaulOrder[]
    const orderIds = allOrders.map((o) => o.id)

    const itemsMap = new Map<number, HaulOrderItem[]>()
    if (orderIds.length > 0) {
      const { data: itemsData } = await auth.admin
        .schema("db_kanggotan2")
        .from("haul_order_items")
        .select("*")
        .in("order_id", orderIds)
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true })

      for (const item of (itemsData || []) as HaulOrderItem[]) {
        const list = itemsMap.get(item.order_id) ?? []
        list.push(item)
        itemsMap.set(item.order_id, list)
      }
    }

    const enriched: HaulOrder[] = allOrders.map((o) => ({
      ...o,
      items: itemsMap.get(o.id) ?? [],
    }))

    // Ringkasan KPI keuangan & arwah (dari semua order tahun ini)
    const paidQris = enriched.filter(
      (o) => o.payment_status === "paid" && o.payment_method === "qris"
    )
    const paidCash = enriched.filter(
      (o) => o.payment_status === "paid" && o.payment_method === "cash_panitia"
    )
    const pendingCash = enriched.filter(
      (o) => o.payment_status === "pending" && o.payment_method === "cash_panitia"
    )
    const pendingQris = enriched.filter(
      (o) => o.payment_status === "pending" && o.payment_method === "qris"
    )
    const manualReview = enriched.filter(
      (o) => o.payment_status === "pending" && o.needs_manual_review
    )

    const paidOnlineArwahs =
      paidQris.reduce((s, o) => s + o.arwah_count, 0) +
      paidCash.reduce((s, o) => s + o.arwah_count, 0)
    const countsData = (countsRes.data || {}) as { arwahs_count?: number }
    const totalArchiveArwahs = Number(countsData.arwahs_count ?? 0)
    const estimatedManualArwahs = Math.max(0, totalArchiveArwahs - paidOnlineArwahs)

    const stats = {
      totalOrders: enriched.length,
      paidQrisCount: paidQris.length,
      paidQrisArwahs: paidQris.reduce((s, o) => s + o.arwah_count, 0),
      paidQrisSubtotal: paidQris.reduce((s, o) => s + o.subtotal, 0),
      paidQrisTotal: paidQris.reduce((s, o) => s + o.total_amount, 0),
      paidCashCount: paidCash.length,
      paidCashArwahs: paidCash.reduce((s, o) => s + o.arwah_count, 0),
      paidCashTotal: paidCash.reduce((s, o) => s + o.total_amount, 0),
      pendingCashCount: pendingCash.length,
      pendingQrisCount: pendingQris.length,
      manualReviewCount: manualReview.length,
      expiredCount: enriched.filter((o) => o.payment_status === "expired").length,
      totalArchiveArwahs,
      estimatedManualArwahs,
    }

    // Filter untuk tabel
    let filtered = enriched
    if (statusFilter === "manual_review") {
      filtered = filtered.filter(
        (o) => o.payment_status === "pending" && o.needs_manual_review
      )
    } else if (statusFilter !== "all") {
      filtered = filtered.filter((o) => o.payment_status === statusFilter)
    }

    if (methodFilter !== "all") {
      filtered = filtered.filter((o) => o.payment_method === methodFilter)
    }

    if (search) {
      filtered = filtered.filter(
        (o) =>
          o.order_code.toLowerCase().includes(search) ||
          o.sender_name.toLowerCase().includes(search) ||
          o.sender_address.toLowerCase().includes(search) ||
          o.sender_phone.toLowerCase().includes(search) ||
          (o.items || []).some((i) =>
            i.arwah_name.toLowerCase().includes(search)
          )
      )
    }

    return NextResponse.json({
      orders: filtered,
      stats,
      settings,
      fromDb,
      availableYears,
      isSuperAdmin: auth.isSuperAdmin,
    })
  } catch (err) {
    console.error("[GET /api/dashboard/haul/orders] error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat pesanan Haul" },
      { status: 500 }
    )
  }
}
