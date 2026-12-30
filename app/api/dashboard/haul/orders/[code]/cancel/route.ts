import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import {
  fetchOrderWithItemsByCode,
  requireDashboardUser,
} from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"

export const dynamic = "force-dynamic"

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
    return NextResponse.json(
      { error: "Pesanan yang sudah lunas tidak dapat dibatalkan." },
      { status: 400 }
    )
  }

  const { error } = await auth.admin
    .schema("db_kanggotan2")
    .from("haul_orders")
    .update({
      payment_status: "cancelled",
      needs_manual_review: false,
    })
    .eq("id", order.id)
    .in("payment_status", ["pending", "expired"])

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  revalidatePath("/dashboard/haul/pesanan")

  await logActivityServer({
    actorId: auth.user.id,
    actorName: auth.displayName,
    actorEmail: auth.user.email,
    module: "haul",
    action: "cancel",
    targetLabel: `${order.order_code} · ${order.sender_name}`,
    changes: { previous_status: order.payment_status },
  })

  return NextResponse.json({ success: true })
}
