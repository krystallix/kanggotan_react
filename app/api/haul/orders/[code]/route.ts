import { NextRequest, NextResponse } from "next/server"
import {
  expireOrderIfOverdue,
  fetchOrderWithItemsByCode,
  getHaulSettingsForYear,
  toPublicOrderDetail,
} from "@/lib/haul/server"

export const dynamic = "force-dynamic"

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params
  const order = await fetchOrderWithItemsByCode(code)

  if (!order) {
    return NextResponse.json(
      { error: "Pesanan tidak ditemukan." },
      { status: 404 }
    )
  }

  const normalizedOrder = await expireOrderIfOverdue(order)
  const { settings } = await getHaulSettingsForYear(
    normalizedOrder.hijri_year ?? normalizedOrder.year ?? undefined
  )

  return NextResponse.json({
    order: toPublicOrderDetail(normalizedOrder, settings),
  })
}
