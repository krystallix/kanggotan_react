import { NextRequest, NextResponse } from "next/server"
import { getHaulSettingsForYear, requireDashboardUser } from "@/lib/haul/server"
import type { HaulOrder, HaulOrderItem } from "@/types/haul-order"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const sp = request.nextUrl.searchParams
  const currentYear = new Date().getFullYear()
  const parsedYear = Number(sp.get("year"))
  const year =
    Number.isInteger(parsedYear) && parsedYear >= 2018 && parsedYear <= currentYear + 1
      ? parsedYear
      : currentYear

  const statusFilter = sp.get("status") || "all"
  const methodFilter = sp.get("method") || "all"
  const search = (sp.get("q") || "").trim().toLowerCase()

  try {
    // Tandai order pending yang lewat tenggat sebagai expired terlebih dahulu
    await auth.admin
      .schema("db_kanggotan2")
      .from("haul_orders")
      .update({ payment_status: "expired", needs_manual_review: false })
      .eq("year", year)
      .eq("payment_status", "pending")
      .lte("expires_at", new Date().toISOString())

    const [{ data: ordersData, error: ordersErr }, { settings, fromDb }, arwahTotalRes] =
      await Promise.all([
        auth.admin
          .schema("db_kanggotan2")
          .from("haul_orders")
          .select("*")
          .eq("year", year)
          .order("created_at", { ascending: false })
          .limit(500),
        getHaulSettingsForYear(year),
        auth.admin
          .schema("db_kanggotan2")
          .from("arwahs")
          .select("*", { count: "exact", head: true })
          .gte("created_at", `${year}-01-01`)
          .lt("created_at", `${year + 1}-01-01`),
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
    const totalArchiveArwahs = arwahTotalRes.count ?? 0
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
