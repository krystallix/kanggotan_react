import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  checkRateLimit,
  expireOrderIfOverdue,
  fetchOrderWithItemsByCode,
  getClientIp,
  getHaulSettingsForYear,
  syncOrderStatusWithRisewise,
  toPublicOrderDetail,
} from "@/lib/haul/server"

export const dynamic = "force-dynamic"

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params
  const ip = getClientIp(request)
  const rate = checkRateLimit(`check-order:${ip}:${code.toUpperCase()}`, 30, 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu sering mengecek status. Tunggu beberapa detik." },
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

  try {
    let latestOrder = order
    let promoted = false

    if (
      order.payment_method === "qris" &&
      (order.payment_status === "pending" || order.payment_status === "expired")
    ) {
      const synced = await syncOrderStatusWithRisewise(order)
      latestOrder = synced.order
      promoted = synced.promoted
    } else {
      latestOrder = await expireOrderIfOverdue(order)
    }

    if (promoted) {
      revalidatePath("/haul-massal")
      revalidatePath("/dashboard/haul/data")
      revalidatePath("/dashboard/haul/pesanan")
    }

    const { settings } = await getHaulSettingsForYear(
      latestOrder.hijri_year ?? latestOrder.year ?? undefined
    )
    return NextResponse.json({
      success: true,
      promoted,
      order: toPublicOrderDetail(latestOrder, settings),
    })
  } catch (err) {
    console.error("[POST /api/haul/orders/[code]/check] error:", err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status pembayaran saat ini.",
      },
      { status: 500 }
    )
  }
}
