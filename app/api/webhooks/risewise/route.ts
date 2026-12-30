import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { verifyRisewiseWebhookSignature } from "@/lib/haul/risewise"
import {
  getAdminSupabase,
  promoteHaulOrderServer,
} from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"

export const dynamic = "force-dynamic"

interface RisewiseWebhookPayload {
  id?: string
  event?: string
  timestamp?: string
  data?: {
    trxId?: string
    externalId?: string
    totalAmount?: number
    paidAt?: string
    payerName?: string
    matchedMutationId?: string
    confirmedBy?: string
    candidates?: Array<{
      trxId: string
      externalId: string
    }>
  }
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text()
  const signature = request.headers.get("x-risewise-signature")
  const timestamp = request.headers.get("x-risewise-timestamp")
  const headerEvent = request.headers.get("x-risewise-event")

  const verification = verifyRisewiseWebhookSignature(rawBody, timestamp, signature)
  if (!verification.valid) {
    return NextResponse.json(
      { error: verification.reason || "Invalid webhook signature" },
      { status: 401 }
    )
  }

  let payload: RisewiseWebhookPayload
  try {
    payload = JSON.parse(rawBody) as RisewiseWebhookPayload
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
  }

  const event = payload.event || headerEvent || ""
  const data = payload.data || {}
  const admin = getAdminSupabase()

  try {
    if (event === "webhook.ping") {
      return NextResponse.json({ ok: true, pong: true })
    }

    if (event === "payment.paid") {
      const orderCode = data.externalId?.trim().toUpperCase()
      if (!orderCode) {
        return NextResponse.json({ ok: true, ignored: "missing externalId" })
      }

      // Pastikan order ada di db_kanggotan2 (aman jika merchant yang sama juga dipakai aplikasi lain)
      const { data: existing } = await admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .select("order_code")
        .eq("order_code", orderCode)
        .maybeSingle()

      if (!existing) {
        return NextResponse.json({ ok: true, ignored: "order not found in haul_orders" })
      }

      const result = await promoteHaulOrderServer({
        orderCode,
        verifiedBy: data.confirmedBy || "webhook",
        paidAt: data.paidAt || new Date().toISOString(),
        payerName: data.payerName || null,
        mutationId: data.matchedMutationId || null,
      })

      revalidatePath("/haul-massal")
      revalidatePath("/dashboard/haul/data")
      revalidatePath("/dashboard/haul/pesanan")

      if (!result.already_promoted) {
        await logActivityServer({
          actorName: "Risewise Webhook",
          module: "haul",
          action: "paid_webhook",
          targetLabel: orderCode,
          changes: {
            arwah_count: result.arwah_count ?? null,
            payer_name: data.payerName ?? null,
            total_amount: data.totalAmount ?? null,
          },
        })
      }

      return NextResponse.json({ ok: true, event, result })
    }

    if (event === "payment.expired") {
      const orderCode = data.externalId?.trim().toUpperCase()
      if (orderCode) {
        await admin
          .schema("db_kanggotan2")
          .from("haul_orders")
          .update({
            payment_status: "expired",
            needs_manual_review: false,
          })
          .eq("order_code", orderCode)
          .eq("payment_status", "pending")
        revalidatePath("/dashboard/haul/pesanan")
      }
      return NextResponse.json({ ok: true, event })
    }

    if (event === "payment.manual_review") {
      const codes = (data.candidates || [])
        .map((c) => c.externalId?.trim().toUpperCase())
        .filter((c): c is string => Boolean(c))

      if (codes.length > 0) {
        await admin
          .schema("db_kanggotan2")
          .from("haul_orders")
          .update({ needs_manual_review: true })
          .in("order_code", codes)
          .eq("payment_status", "pending")
        revalidatePath("/dashboard/haul/pesanan")
      }
      return NextResponse.json({ ok: true, event, flagged: codes.length })
    }

    return NextResponse.json({ ok: true, ignored: event })
  } catch (err) {
    console.error("[POST /api/webhooks/risewise] error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook processing failed" },
      { status: 500 }
    )
  }
}
