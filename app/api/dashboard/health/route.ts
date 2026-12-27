import { NextRequest, NextResponse } from "next/server"
import {
  fetchRisewiseHealth,
  getRisewiseEnvStatus,
  type RisewiseHealthService,
} from "@/lib/haul/risewise"
import { getAdminSupabase, requireDashboardUser } from "@/lib/haul/server"

export const dynamic = "force-dynamic"

export type ServiceStatus = "operational" | "degraded" | "down"

export interface ThirdPartyCheckResult {
  id: string
  name: string
  endpoint: string
  status: ServiceStatus
  latencyMs: number
  httpStatus: number | null
  detail: string
  error: string | null
  checkedAt: string
  meta?: {
    provider?: string
    schema?: string
    configured?: boolean
    connected?: boolean
  }
}

export interface RisewiseUsedService {
  key: "payment_gateway" | "whatsapp_gateway"
  name: string
  usage: string
  status: ServiceStatus
  detail: string
}

export interface RisewiseCheckSummary {
  status: ServiceStatus
  endpoint: string
  httpStatus: number | null
  latencyMs: number
  apiLatencyMs: number | null
  error: string | null
  checkedAt: string
  env: {
    apiUrlConfigured: boolean
    apiKeyConfigured: boolean
    merchantIdConfigured: boolean
    webhookSecretConfigured: boolean
  }
  services: RisewiseUsedService[]
}

export interface DashboardHealthPayload {
  overallStatus: ServiceStatus
  checkedAt: string
  risewise?: RisewiseCheckSummary
  supabase?: ThirdPartyCheckResult
  tanggalanJawa?: ThirdPartyCheckResult
}

function normalizeStatus(raw: string | undefined | null): ServiceStatus {
  const val = (raw || "").toLowerCase()
  if (val === "operational" || val === "ok" || val === "healthy" || val === "up") {
    return "operational"
  }
  if (val === "degraded" || val === "warning" || val === "partial") {
    return "degraded"
  }
  return "down"
}

function matchUsedRisewiseServices(
  services: RisewiseHealthService[]
): RisewiseUsedService[] {
  const result: RisewiseUsedService[] = []

  const payment = services.find(
    (s) =>
      s.href === "/services/payment-gateway" ||
      /payment|qris|gobiz/i.test(s.name)
  )
  if (payment) {
    result.push({
      key: "payment_gateway",
      name: payment.name,
      usage: "Pembayaran QRIS Haul Massal",
      status: normalizeStatus(payment.status),
      detail: payment.detail,
    })
  }

  const whatsapp = services.find(
    (s) =>
      s.href === "/services/messaging" ||
      /whatsapp|wa-api|messaging/i.test(s.name)
  )
  if (whatsapp) {
    result.push({
      key: "whatsapp_gateway",
      name: whatsapp.name,
      usage: "Notifikasi WA Pesanan Lunas Haul Massal",
      status: normalizeStatus(whatsapp.status),
      detail: whatsapp.detail,
    })
  }

  return result
}

async function checkRisewise(): Promise<RisewiseCheckSummary> {
  const env = getRisewiseEnvStatus()
  const res = await fetchRisewiseHealth()
  const checkedAt = new Date().toISOString()

  if (!res.ok || !res.data) {
    const errorDetail =
      res.httpStatus === 401
        ? `${res.error || "Unauthorized"} — Endpoint health Risewise belum mengizinkan akses X-API-Key / publik.`
        : res.error
    return {
      status: "down",
      endpoint: res.endpoint,
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      apiLatencyMs: null,
      error: errorDetail,
      checkedAt,
      env: {
        apiUrlConfigured: env.apiUrlConfigured,
        apiKeyConfigured: env.apiKeyConfigured,
        merchantIdConfigured: env.merchantIdConfigured,
        webhookSecretConfigured: env.webhookSecretConfigured,
      },
      services: [],
    }
  }

  const usedServices = matchUsedRisewiseServices(res.data.services)

  let status = normalizeStatus(res.data.status)
  if (usedServices.length > 0) {
    const hasDown = usedServices.some((s) => s.status === "down")
    const hasDegraded = usedServices.some((s) => s.status === "degraded")
    if (hasDown) status = "down"
    else if (hasDegraded) status = "degraded"
    else status = "operational"
  }

  return {
    status,
    endpoint: res.endpoint,
    httpStatus: res.httpStatus,
    latencyMs: res.latencyMs,
    apiLatencyMs: res.data.apiLatencyMs,
    error: null,
    checkedAt,
    env: {
      apiUrlConfigured: env.apiUrlConfigured,
      apiKeyConfigured: env.apiKeyConfigured,
      merchantIdConfigured: env.merchantIdConfigured,
      webhookSecretConfigured: env.webhookSecretConfigured,
    },
    services: usedServices,
  }
}

async function checkSupabase(): Promise<ThirdPartyCheckResult> {
  const checkedAt = new Date().toISOString()
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || ""
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
  const configured = Boolean(rawUrl && hasServiceKey)
  let hostLabel = "Belum dikonfigurasi"
  if (rawUrl) {
    try {
      hostLabel = new URL(rawUrl).host
    } catch {
      hostLabel = rawUrl.replace(/\/$/, "")
    }
  }
  const endpoint = `${hostLabel} · schema: db_kanggotan2`
  const startedAt = Date.now()

  if (!configured) {
    return {
      id: "supabase",
      name: "Database Supabase (db_kanggotan2)",
      endpoint,
      status: "down",
      latencyMs: 0,
      httpStatus: null,
      detail: "Environment variable Supabase belum lengkap",
      error: "NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak ditemukan",
      checkedAt,
      meta: {
        provider: "supabase",
        schema: "db_kanggotan2",
        configured: false,
        connected: false,
      },
    }
  }

  try {
    const admin = getAdminSupabase()
    const [sendersRes, ordersRes] = await Promise.all([
      admin
        .schema("db_kanggotan2")
        .from("senders")
        .select("id", { count: "exact", head: true }),
      admin
        .schema("db_kanggotan2")
        .from("haul_orders")
        .select("id", { count: "exact", head: true }),
    ])

    const latencyMs = Date.now() - startedAt
    const queryError = sendersRes.error || ordersRes.error
    if (queryError) {
      return {
        id: "supabase",
        name: "Database Supabase (db_kanggotan2)",
        endpoint,
        status: "down",
        latencyMs,
        httpStatus: null,
        detail: "Gagal mengakses schema db_kanggotan2",
        error: queryError.message,
        checkedAt,
        meta: {
          provider: "supabase",
          schema: "db_kanggotan2",
          configured: true,
          connected: false,
        },
      }
    }

    return {
      id: "supabase",
      name: "Database Supabase (db_kanggotan2)",
      endpoint,
      status: latencyMs > 3000 ? "degraded" : "operational",
      latencyMs,
      httpStatus: 200,
      detail: `Connected • ${(sendersRes.count ?? 0).toLocaleString("id-ID")} pengirim • ${(ordersRes.count ?? 0).toLocaleString("id-ID")} pesanan haul`,
      error: null,
      checkedAt,
      meta: {
        provider: "supabase",
        schema: "db_kanggotan2",
        configured: true,
        connected: true,
      },
    }
  } catch (err) {
    return {
      id: "supabase",
      name: "Database Supabase (db_kanggotan2)",
      endpoint,
      status: "down",
      latencyMs: Date.now() - startedAt,
      httpStatus: null,
      detail: "Koneksi database gagal",
      error: err instanceof Error ? err.message : "Unknown error",
      checkedAt,
      meta: {
        provider: "supabase",
        schema: "db_kanggotan2",
        configured: true,
        connected: false,
      },
    }
  }
}

async function checkTanggalanJawa(): Promise<ThirdPartyCheckResult> {
  const checkedAt = new Date().toISOString()
  const nowWib = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" })
  )
  const year = nowWib.getFullYear()
  const month = nowWib.getMonth() + 1
  const day = nowWib.getDate()
  const endpoint = `https://tanggalanjawa.com/api/calendar?year=${year}&month=${month}&day=${day}`
  const startedAt = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)

  try {
    const res = await fetch(endpoint, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    })
    const latencyMs = Date.now() - startedAt
    const json = (await res.json().catch(() => null)) as {
      weekday?: string
      pasaran?: string
    } | null

    if (!res.ok || !json?.weekday || !json?.pasaran) {
      return {
        id: "tanggalanjawa",
        name: "Tanggalan Jawa API (Pasaran)",
        endpoint: "https://tanggalanjawa.com/api/calendar",
        status: "degraded",
        latencyMs,
        httpStatus: res.status,
        detail: "API tidak mengembalikan pasaran valid (fallback lokal aktif)",
        error: `HTTP ${res.status}`,
        checkedAt,
      }
    }

    return {
      id: "tanggalanjawa",
      name: "Tanggalan Jawa API (Pasaran)",
      endpoint: "https://tanggalanjawa.com/api/calendar",
      status: latencyMs > 3000 ? "degraded" : "operational",
      latencyMs,
      httpStatus: res.status,
      detail: `Hari ini: ${json.weekday} ${json.pasaran}`,
      error: null,
      checkedAt,
    }
  } catch (err) {
    const latencyMs = Date.now() - startedAt
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Timeout (>5 detik)"
          : err.message
        : "Gagal menghubungi API"
    return {
      id: "tanggalanjawa",
      name: "Tanggalan Jawa API (Pasaran)",
      endpoint: "https://tanggalanjawa.com/api/calendar",
      status: "degraded",
      latencyMs,
      httpStatus: null,
      detail: "Tidak terjangkau (fallback kalkulasi lokal aktif)",
      error: message,
      checkedAt,
    }
  } finally {
    clearTimeout(timer)
  }
}

function computeOverallStatus(
  risewise?: RisewiseCheckSummary,
  supabase?: ThirdPartyCheckResult,
  tanggalanJawa?: ThirdPartyCheckResult
): ServiceStatus {
  const coreStatuses: ServiceStatus[] = []
  if (risewise) coreStatuses.push(risewise.status)
  if (supabase) coreStatuses.push(supabase.status)

  if (coreStatuses.includes("down")) return "down"
  if (
    coreStatuses.includes("degraded") ||
    tanggalanJawa?.status === "degraded" ||
    tanggalanJawa?.status === "down"
  ) {
    return "degraded"
  }
  return "operational"
}

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const target = request.nextUrl.searchParams.get("target") || "all"
  const checkedAt = new Date().toISOString()

  if (target === "risewise") {
    const risewise = await checkRisewise()
    return NextResponse.json({
      overallStatus: risewise.status,
      checkedAt,
      risewise,
    } satisfies DashboardHealthPayload)
  }

  if (target === "supabase") {
    const supabase = await checkSupabase()
    return NextResponse.json({
      overallStatus: supabase.status,
      checkedAt,
      supabase,
    } satisfies DashboardHealthPayload)
  }

  if (target === "tanggalanjawa") {
    const tanggalanJawa = await checkTanggalanJawa()
    return NextResponse.json({
      overallStatus: tanggalanJawa.status,
      checkedAt,
      tanggalanJawa,
    } satisfies DashboardHealthPayload)
  }

  const [risewise, supabase, tanggalanJawa] = await Promise.all([
    checkRisewise(),
    checkSupabase(),
    checkTanggalanJawa(),
  ])

  const payload: DashboardHealthPayload = {
    overallStatus: computeOverallStatus(risewise, supabase, tanggalanJawa),
    checkedAt,
    risewise,
    supabase,
    tanggalanJawa,
  }

  return NextResponse.json(payload)
}
