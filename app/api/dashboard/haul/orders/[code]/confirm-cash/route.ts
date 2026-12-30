import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  fetchOrderWithItemsByCode,
  promoteHaulOrderServer,
  requireDashboardUser,
} from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"

export const dynamic = "force-dynamic"

/**
 * Konfirmasi 1-klik panitia untuk Metode 2 (Booking Tunai ke Panitia).
 * Mendukung konfirmasi order 'pending' maupun 'expired' (bila warga datang
 * langsung setor cash ke posko setelah melewati batas waktu).
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const { code } = await context.params
  const order = await fetchOrderWithItemsByCode(code)

  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    )
  }

  if (order.payment_status === "paid") {
    return NextResponse.json({
      success: true,
      alreadyPaid: true,
      message: "Pesanan ini sudah berstatus LUNAS.",
    })
  }

  if (order.payment_status === "cancelled") {
    return NextResponse.json(
      { error: "Pesanan yang sudah dibatalkan tidak dapat disahkan." },
      { status: 400 }
    )
  }

  try {
    const verifiedBy = `tunai:${auth.user.email || auth.displayName}`
    const result = await promoteHaulOrderServer({
      orderCode: order.order_code,
      verifiedBy,
      paidAt: new Date().toISOString(),
    })

    revalidatePath("/haul-massal")
    revalidatePath("/dashboard/haul/data")
    revalidatePath("/dashboard/haul/pesanan")

    await logActivityServer({
      actorId: auth.user.id,
      actorName: auth.displayName,
      actorEmail: auth.user.email,
      module: "haul",
      action: "confirm_cash",
      targetLabel: `${order.order_code} · ${order.sender_name}`,
      changes: {
        hijri_year: order.hijri_year,
        arwah_count: order.arwah_count,
        total_amount: order.total_amount,
      },
    })

    return NextResponse.json({
      success: true,
      result,
      message: `Pesanan ${order.order_code} (${order.arwah_count} arwah) disahkan LUNAS & masuk ke arsip Haul Massal.`,
    })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengonfirmasi pembayaran tunai.",
      },
      { status: 500 }
    )
  }
}
