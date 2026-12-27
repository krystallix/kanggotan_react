"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { formatDateTimeWib } from "@/types/haul-order"
import type {
  DashboardHealthPayload,
  RisewiseCheckSummary,
  ServiceStatus,
  ThirdPartyCheckResult,
} from "@/app/api/dashboard/health/route"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Gauge,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react"

type CheckTarget = "all" | "risewise" | "supabase" | "tanggalanjawa"

function StatusPill({
  status,
  label,
}: {
  status: ServiceStatus
  label?: string
}) {
  const styles =
    status === "operational"
      ? "border-emerald-200/80 bg-emerald-50/80 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
      : status === "degraded"
        ? "border-amber-200/80 bg-amber-50/80 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
        : "border-rose-200/80 bg-rose-50/80 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"

  const text =
    label ||
    (status === "operational"
      ? "Operational"
      : status === "degraded"
        ? "Degraded"
        : "Down")

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight",
        styles
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "operational"
            ? "bg-emerald-500"
            : status === "degraded"
              ? "bg-amber-500"
              : "bg-rose-500"
        )}
      />
      {text}
    </span>
  )
}

function StatusText({
  status,
  label,
}: {
  status: ServiceStatus
  label?: string
}) {
  const color =
    status === "operational"
      ? "text-emerald-700 dark:text-emerald-400"
      : status === "degraded"
        ? "text-amber-700 dark:text-amber-400"
        : "text-rose-700 dark:text-rose-400"

  const text =
    label ||
    (status === "operational"
      ? "Operational"
      : status === "degraded"
        ? "Degraded"
        : "Down")

  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-medium", color)}>
      <span
        className={cn(
          "inline-block size-2 rounded-full",
          status === "operational"
            ? "bg-emerald-500"
            : status === "degraded"
              ? "bg-amber-500"
              : "bg-rose-500"
        )}
      />
      {text}
    </span>
  )
}

function LatencyTag({ ms }: { ms: number | null | undefined }) {
  if (ms == null) {
    return (
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
        —
      </span>
    )
  }

  const tone =
    ms < 400
      ? "text-emerald-700 dark:text-emerald-400"
      : ms < 1500
        ? "text-amber-700 dark:text-amber-400"
        : "text-rose-700 dark:text-rose-400"

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border/80 bg-secondary/40 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums",
        tone
      )}
    >
      <Gauge className="size-3 opacity-70" />
      {ms} ms
    </span>
  )
}

function computeCombinedStatus(
  risewise: RisewiseCheckSummary | null,
  supabase: ThirdPartyCheckResult | null,
  tanggalanJawa: ThirdPartyCheckResult | null
): ServiceStatus {
  const core: ServiceStatus[] = []
  if (risewise) core.push(risewise.status)
  if (supabase) core.push(supabase.status)
  if (core.includes("down")) return "down"
  if (
    core.includes("degraded") ||
    tanggalanJawa?.status === "degraded" ||
    tanggalanJawa?.status === "down"
  ) {
    return "degraded"
  }
  return "operational"
}

function RowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="flex items-center gap-3.5">
        <div className="size-9 animate-pulse rounded-xl bg-secondary" />
        <div className="space-y-1.5">
          <div className="h-3.5 w-44 animate-pulse rounded bg-secondary" />
          <div className="h-3 w-64 animate-pulse rounded bg-secondary/70" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-5 w-16 animate-pulse rounded-md bg-secondary" />
        <div className="h-5 w-20 animate-pulse rounded-full bg-secondary" />
      </div>
    </div>
  )
}

export default function HealthMonitorClient() {
  const [risewise, setRisewise] = useState<RisewiseCheckSummary | null>(null)
  const [supabase, setSupabase] = useState<ThirdPartyCheckResult | null>(null)
  const [tanggalanJawa, setTanggalanJawa] = useState<ThirdPartyCheckResult | null>(null)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const [loadingTarget, setLoadingTarget] = useState<CheckTarget | null>("all")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const runCheck = useCallback(async (target: CheckTarget = "all", silent = false) => {
    setLoadingTarget(target)
    setErrorMsg(null)
    try {
      const qs = target === "all" ? "" : `?target=${encodeURIComponent(target)}`
      const res = await fetch(`/api/dashboard/health${qs}`, {
        method: "GET",
        cache: "no-store",
      })
      const json = (await res.json()) as DashboardHealthPayload & { error?: string }

      if (!res.ok) {
        throw new Error(json.error || `Gagal memeriksa health (HTTP ${res.status})`)
      }

      if (json.risewise) setRisewise(json.risewise)
      if (json.supabase) setSupabase(json.supabase)
      if (json.tanggalanJawa) setTanggalanJawa(json.tanggalanJawa)
      setCheckedAt(json.checkedAt)

      if (!silent) {
        toast.success(
          target === "all"
            ? "Status seluruh layanan diperbarui"
            : `Status ${target} diperbarui`
        )
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal memeriksa status layanan."
      setErrorMsg(msg)
      if (!silent) toast.error(msg)
    } finally {
      setLoadingTarget(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await fetch("/api/dashboard/health", {
          method: "GET",
          cache: "no-store",
        })
        const json = (await res.json()) as DashboardHealthPayload & { error?: string }
        if (!active) return
        if (!res.ok) {
          throw new Error(json.error || `Gagal memeriksa health (HTTP ${res.status})`)
        }
        if (json.risewise) setRisewise(json.risewise)
        if (json.supabase) setSupabase(json.supabase)
        if (json.tanggalanJawa) setTanggalanJawa(json.tanggalanJawa)
        setCheckedAt(json.checkedAt)
      } catch (err) {
        if (!active) return
        setErrorMsg(
          err instanceof Error ? err.message : "Gagal memeriksa status layanan."
        )
      } finally {
        if (active) setLoadingTarget(null)
      }
    })()

    return () => {
      active = false
    }
  }, [])

  const overallStatus = computeCombinedStatus(risewise, supabase, tanggalanJawa)
  const isInitialLoading = loadingTarget === "all" && !checkedAt

  const allStatuses: ServiceStatus[] = []
  if (supabase) allStatuses.push(supabase.status)
  if (risewise) {
    if (risewise.services.length > 0) {
      for (const s of risewise.services) allStatuses.push(s.status)
    } else {
      allStatuses.push(risewise.status)
    }
  }
  if (tanggalanJawa) allStatuses.push(tanggalanJawa.status)

  const healthyCount = allStatuses.filter((s) => s === "operational").length
  const totalCount = allStatuses.length

  const latencies = [
    supabase?.latencyMs,
    risewise?.latencyMs,
    tanggalanJawa?.latencyMs,
  ].filter((v): v is number => typeof v === "number" && v > 0)
  const avgLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : null

  const envItems = risewise
    ? [
        { key: "RISEWISE_API_URL", ok: risewise.env.apiUrlConfigured },
        { key: "RISEWISE_API_KEY", ok: risewise.env.apiKeyConfigured },
        { key: "RISEWISE_MERCHANT_ID", ok: risewise.env.merchantIdConfigured },
        { key: "RISEWISE_WEBHOOK_SECRET", ok: risewise.env.webhookSecretConfigured },
      ]
    : []
  const envReadyCount = envItems.filter((e) => e.ok).length

  return (
    <div className="space-y-6">
      {/* Top Status Hero Card */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {isInitialLoading
                ? "Memeriksa konektivitas layanan..."
                : overallStatus === "operational"
                  ? "Semua Sistem Operasional"
                  : overallStatus === "degraded"
                    ? "Sebagian Layanan Terganggu"
                    : "Gangguan Koneksi Terdeteksi"}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" />
                {checkedAt ? (
                  <>
                    Terakhir dicek{" "}
                    <strong className="font-mono font-medium text-foreground">
                      {formatDateTimeWib(checkedAt)}
                    </strong>
                  </>
                ) : (
                  "Menjalankan pengecekan awal..."
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              size="sm"
              onClick={() => void runCheck("all", false)}
              disabled={loadingTarget !== null}
              className="h-9 gap-2 rounded-xl px-4"
            >
              {loadingTarget === "all" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              Cek Semua
            </Button>
          </div>
        </div>

        {/* Compact KPI Metrics Strip */}
        <div className="grid grid-cols-3 divide-x divide-border border-t border-border bg-secondary/25">
          <div className="px-4 py-3 sm:px-6">
            <p className="text-[11px] font-medium text-muted-foreground">
              Layanan Aktif
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums sm:text-lg">
              {isInitialLoading ? "—" : `${healthyCount}/${totalCount}`}
            </p>
          </div>
          <div className="px-4 py-3 sm:px-6">
            <p className="text-[11px] font-medium text-muted-foreground">
              Rata-rata Latensi
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums sm:text-lg">
              {avgLatency != null ? `${avgLatency} ms` : "—"}
            </p>
          </div>
          <div className="px-4 py-3 sm:px-6">
            <p className="text-[11px] font-medium text-muted-foreground">
              ENV Gateway
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums sm:text-lg">
              {envItems.length > 0 ? `${envReadyCount}/${envItems.length}` : "—"}
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">Gagal mengambil data health</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Unified Service Status List */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border bg-secondary/25 px-5 py-3">
          <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
            Layanan &amp; Third-Party API
          </h2>
        </div>

        {isInitialLoading ? (
          <div className="divide-y divide-border">
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {/* 1. Database Supabase (db_kanggotan2) */}
            <div className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-secondary/15 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
                  <Database className="size-4" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {supabase?.name || "Database Supabase (db_kanggotan2)"}
                    </h3>
                  </div>
                  {supabase?.endpoint && (
                    <p className="truncate font-mono text-[11px] text-muted-foreground/80">
                      {supabase.endpoint}
                    </p>
                  )}
                  {supabase?.error && (
                    <p className="mt-1 font-mono text-[11px] text-rose-600 dark:text-rose-400">
                      {supabase.error}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 self-end sm:self-center">
                <LatencyTag ms={supabase?.latencyMs} />
                {supabase && (
                  <StatusPill
                    status={supabase.status}
                    label={
                      supabase.meta?.connected === true
                        ? "Connected"
                        : supabase.meta?.connected === false
                          ? "Disconnected"
                          : undefined
                    }
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Cek ulang Supabase"
                  disabled={loadingTarget !== null}
                  onClick={() => void runCheck("supabase", false)}
                  className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                >
                  {loadingTarget === "supabase" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>

            {/* 2. Risewise Gateway (QRIS & WA-API) — sub-services memakai list datar */}
            <div className="px-5 py-4 transition-colors hover:bg-secondary/15">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
                    <Globe className="size-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground">
                        Risewise Gateway
                      </h3>
                      {risewise?.httpStatus != null && (
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[10px] font-medium",
                            risewise.httpStatus >= 200 && risewise.httpStatus < 300
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          )}
                        >
                          HTTP {risewise.httpStatus}
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-[11px] text-muted-foreground/80">
                      GET {risewise?.endpoint || "https://arkane.my.id/api/control-center/health"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 self-end sm:self-center">
                  <LatencyTag ms={risewise?.latencyMs} />
                  {risewise && <StatusPill status={risewise.status} />}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Cek ulang Risewise Gateway"
                    disabled={loadingTarget !== null}
                    onClick={() => void runCheck("risewise", false)}
                    className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    {loadingTarget === "risewise" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              {risewise?.error ? (
                <p className="mt-3 ml-0 border-l-2 border-rose-400/70 pl-3 font-mono text-xs text-rose-700 sm:ml-12 dark:text-rose-400">
                  {risewise.error}
                </p>
              ) : risewise && risewise.services.length > 0 ? (
                <div className="mt-3 ml-0 divide-y divide-border/60 border-l border-border pl-4 sm:ml-12">
                  {risewise.services.map((svc) => (
                    <div
                      key={svc.key}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
                    >
                      <p className="text-xs font-semibold text-foreground">
                        {svc.name}
                      </p>
                      <StatusText status={svc.status} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 3. Tanggalan Jawa API (Pasaran) */}
            <div className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-secondary/15 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-primary">
                  <Calendar className="size-4" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {tanggalanJawa?.name || "Tanggalan Jawa API (Pasaran)"}
                    </h3>
                  </div>
                  <p className="truncate font-mono text-[11px] text-muted-foreground/80">
                    GET {tanggalanJawa?.endpoint || "https://tanggalanjawa.com/api/calendar"}
                  </p>
                  {tanggalanJawa?.error && (
                    <p className="mt-1 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                      {tanggalanJawa.error}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 self-end sm:self-center">
                <LatencyTag ms={tanggalanJawa?.latencyMs} />
                {tanggalanJawa && <StatusPill status={tanggalanJawa.status} />}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Cek ulang Tanggalan Jawa API"
                  disabled={loadingTarget !== null}
                  onClick={() => void runCheck("tanggalanjawa", false)}
                  className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
                >
                  {loadingTarget === "tanggalanjawa" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Server Environment Readiness */}
      {envItems.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                Konfigurasi Server (ENV Risewise)
              </h2>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              {envReadyCount}/{envItems.length} terpasang
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {envItems.map((item) => (
              <div
                key={item.key}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5",
                  item.ok
                    ? "border-border bg-secondary/25"
                    : "border-rose-200/80 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30"
                )}
              >
                <span className="truncate font-mono text-[11px] font-medium text-foreground">
                  {item.key}
                </span>
                {item.ok ? (
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
