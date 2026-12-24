import crypto from "crypto"
import type { QrisAmountStrategy } from "@/types/haul-order"

export interface RisewiseTransaction {
  id: string
  externalId: string
  description: string
  baseAmount: number
  uniqueCode: number
  feeAmount: number
  totalAmount: number
  amountStrategy: QrisAmountStrategy
  dynamicQris: string
  status: "pending" | "paid" | "expired" | "cancelled"
  needsManualReview?: boolean
  createdAt: string
  expiresAt: string
  paidAt: string | null
  matchedMutationId: string | null
  payerName: string | null
  confirmedBy?: string | null
}

export interface RisewiseCreateQrisResponse {
  success: boolean
  idempotentReplay?: boolean
  transaction: RisewiseTransaction
  qrDataUrl?: string
  checkoutUrl?: string
  merchant?: {
    id?: string
    name: string
    city: string
  }
}

export interface RisewiseCheckResponse {
  success: boolean
  transaction: RisewiseTransaction
  matchedCount?: number
  manualReviewCount?: number
}

function getRisewiseConfig() {
  const apiUrl = process.env.RISEWISE_API_URL?.trim().replace(/\/$/, "") || ""
  const apiKey = process.env.RISEWISE_API_KEY?.trim() || ""
  const merchantId = process.env.RISEWISE_MERCHANT_ID?.trim() || undefined
  const webhookSecret = process.env.RISEWISE_WEBHOOK_SECRET?.trim() || ""
  return { apiUrl, apiKey, merchantId, webhookSecret }
}

export function isRisewiseConfigured(): boolean {
  const { apiUrl, apiKey } = getRisewiseConfig()
  return Boolean(apiUrl && apiKey)
}

export async function createRisewiseDynamicQris(params: {
  amount: number
  externalId: string
  description: string
  amountStrategy: QrisAmountStrategy
  expiryMinutes: number
  returnUrl?: string
}): Promise<RisewiseCreateQrisResponse> {
  const { apiUrl, apiKey, merchantId } = getRisewiseConfig()
  if (!apiUrl || !apiKey) {
    throw new Error(
      "Payment gateway QRIS (RISEWISE_API_URL / RISEWISE_API_KEY) belum dikonfigurasi di server."
    )
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)

  try {
    const res = await fetch(`${apiUrl}/api/payment-gateway/qris`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        "Idempotency-Key": params.externalId,
      },
      body: JSON.stringify({
        amount: params.amount,
        externalId: params.externalId,
        description: params.description,
        merchantId,
        amountStrategy: params.amountStrategy,
        expiryMinutes: params.expiryMinutes,
        returnUrl: params.returnUrl,
      }),
      signal: controller.signal,
      cache: "no-store",
    })

    const json = (await res.json().catch(() => ({}))) as RisewiseCreateQrisResponse & {
      error?: string
    }

    if (!res.ok || !json.transaction) {
      throw new Error(
        json.error || `Gagal membuat QRIS di payment gateway (HTTP ${res.status}).`
      )
    }

    return json
  } finally {
    clearTimeout(timer)
  }
}

export async function checkRisewiseTransaction(
  trxId: string
): Promise<RisewiseCheckResponse> {
  const { apiUrl, apiKey } = getRisewiseConfig()
  if (!apiUrl || !apiKey) {
    throw new Error("RISEWISE_API_URL / RISEWISE_API_KEY belum dikonfigurasi.")
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)

  try {
    const res = await fetch(
      `${apiUrl}/api/payment-gateway/transactions/${encodeURIComponent(trxId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify({ action: "check" }),
        signal: controller.signal,
        cache: "no-store",
      }
    )

    const json = (await res.json().catch(() => ({}))) as RisewiseCheckResponse & {
      error?: string
    }

    if (!res.ok || !json.transaction) {
      throw new Error(
        json.error || `Gagal memeriksa status transaksi di gateway (HTTP ${res.status}).`
      )
    }

    return json
  } finally {
    clearTimeout(timer)
  }
}

const WEBHOOK_REPLAY_WINDOW_SEC = 5 * 60 // 5 minutes

export function verifyRisewiseWebhookSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null
): { valid: boolean; reason?: string } {
  const { webhookSecret } = getRisewiseConfig()
  if (!webhookSecret) {
    return { valid: false, reason: "RISEWISE_WEBHOOK_SECRET belum dikonfigurasi" }
  }
  if (!timestamp || !signature) {
    return { valid: false, reason: "Header signature/timestamp tidak lengkap" }
  }

  const tsNum = Number(timestamp)
  const nowSec = Math.floor(Date.now() / 1000)
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > WEBHOOK_REPLAY_WINDOW_SEC) {
    return { valid: false, reason: "Timestamp webhook kadaluarsa atau tidak valid" }
  }

  const expectedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex")
  const expected = `sha256=${expectedHex}`

  const a = Buffer.from(signature.trim())
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Signature webhook tidak cocok" }
  }

  return { valid: true }
}
