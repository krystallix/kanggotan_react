"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ACTIVITY_ACTION_LABELS,
  ACTIVITY_MODULE_LABELS,
  type ActivityLogRow,
} from "@/types/activity-log"
import { formatDateTimeWib } from "@/types/haul-order"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react"

function formatChangesInline(changes: Record<string, unknown> | null): string {
  if (!changes) return ""
  return Object.entries(changes)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ")
}

export default function ActivityLogsClient() {
  const [logs, setLogs] = useState<ActivityLogRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [moduleFilter, setModuleFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [pruning, setPruning] = useState(false)
  const [dbMissing, setDbMissing] = useState(false)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [search])

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        module: moduleFilter,
      })
      if (debouncedSearch) params.set("q", debouncedSearch)

      const res = await fetch(`/api/dashboard/logs?${params.toString()}`, {
        cache: "no-store",
      })
      const json = (await res.json()) as {
        logs?: ActivityLogRow[]
        total?: number
        pageSize?: number
        dbMissing?: boolean
        isSuperAdmin?: boolean
        error?: string
      }

      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat log aktivitas")
      }

      setLogs(json.logs || [])
      setTotal(json.total ?? 0)
      setPageSize(json.pageSize ?? 50)
      setDbMissing(Boolean(json.dbMissing))
      setIsSuperAdmin(Boolean(json.isSuperAdmin))
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat log aktivitas"
      )
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, moduleFilter, page])

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchLogs()
    }, 0)
    return () => clearTimeout(t)
  }, [fetchLogs])

  const handlePrune = async () => {
    if (!confirm("Bersihkan log yang lebih tua dari 90 hari / melebihi 5.000 baris?")) {
      return
    }
    setPruning(true)
    try {
      const res = await fetch("/api/dashboard/logs", { method: "POST" })
      const json = (await res.json()) as { deletedCount?: number; error?: string }
      if (!res.ok) throw new Error(json.error || "Gagal membersihkan log")
      toast.success(
        `Pembersihan selesai (${json.deletedCount ?? 0} log lama dihapus)`
      )
      await fetchLogs()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membersihkan log")
    } finally {
      setPruning(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Log Aktivitas
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Riwayat perubahan data pengurus · otomatis dibersihkan &gt;90 hari / maks 5.000 baris ({total.toLocaleString("id-ID")} tercatat).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Muat Ulang
          </Button>
          {isSuperAdmin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handlePrune()}
              disabled={pruning}
              className="h-8 gap-1.5 text-xs"
            >
              {pruning ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              Bersihkan Log Lama
            </Button>
          )}
        </div>
      </section>

      {dbMissing && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <p>
            Tabel <code className="font-mono">db_kanggotan2.activity_logs</code> belum ditemukan. Jalankan{" "}
            <code className="font-mono">sql-activity-logs.sql</code> di Supabase SQL Editor terlebih dahulu.
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pelaku, target, atau aksi..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Select
          value={moduleFilter}
          onValueChange={(v) => {
            setModuleFilter(v)
            setPage(1)
          }}
        >
          <SelectTrigger className="h-8 w-[160px] bg-card text-xs">
            <SelectValue placeholder="Semua Modul" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Modul</SelectItem>
            {Object.entries(ACTIVITY_MODULE_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* List Log */}
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Memuat log aktivitas...
          </div>
        ) : logs.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <History className="mx-auto mb-2 size-8 text-muted-foreground/50" />
            <p className="text-sm font-semibold text-foreground">
              Belum ada log aktivitas
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Setiap penambahan, perubahan, dan penghapusan data akan otomatis tercatat di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {logs.map((row) => {
              const modLabel = ACTIVITY_MODULE_LABELS[row.module] || row.module
              const actLabel = ACTIVITY_ACTION_LABELS[row.action] || row.action
              const diffText = formatChangesInline(row.changes)

              return (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
                        {modLabel}
                      </span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-semibold",
                          row.action === "delete" || row.action === "cancel"
                            ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                            : row.action === "create" ||
                                row.action === "confirm_cash" ||
                                row.action === "paid_webhook"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "bg-primary/10 text-primary"
                        )}
                      >
                        {actLabel}
                      </span>
                      <span className="font-semibold text-foreground">
                        {row.target_label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>Oleh: <strong className="text-foreground/90">{row.actor_name}</strong></span>
                      {diffText && (
                        <>
                          <span>·</span>
                          <span className="truncate font-mono">{diffText}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {formatDateTimeWib(row.created_at)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Halaman <strong className="text-foreground">{page}</strong> dari{" "}
            <strong className="text-foreground">{totalPages}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 gap-1 text-xs"
            >
              <ChevronLeft className="size-3.5" />
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 gap-1 text-xs"
            >
              Berikutnya
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
