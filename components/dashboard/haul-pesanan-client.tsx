"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { useAuth } from "@/context/AuthProvider"
import {
  buildDefaultHaulSettings,
  formatDateTimeWib,
  formatRupiah,
  getCurrentHijriYear,
  type HaulOrder,
  type HaulSettings,
  type QrisAmountStrategy,
} from "@/types/haul-order"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  Settings,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react"
import QrScannerDialog, {
  extractHaulOrderCode,
} from "@/components/dashboard/qr-scanner-dialog"

type OrderStats = {
  totalOrders: number
  paidQrisCount: number
  paidQrisArwahs: number
  paidQrisSubtotal: number
  paidQrisTotal: number
  paidCashCount: number
  paidCashArwahs: number
  paidCashTotal: number
  pendingCashCount: number
  pendingQrisCount: number
  manualReviewCount: number
  expiredCount: number
  totalArchiveArwahs: number
  estimatedManualArwahs: number
}

type TabKey =
  | "all"
  | "cash_pending"
  | "qris_pending"
  | "manual_review"
  | "paid"
  | "expired"

function isoToJakartaDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d)
  const map = new Map(parts.map((p) => [p.type, p.value]))
  const hh = map.get("hour") === "24" ? "00" : map.get("hour")
  return `${map.get("year")}-${map.get("month")}-${map.get("day")}T${hh}:${map.get("minute")}`
}

function jakartaDatetimeLocalToIso(localValue: string): string | null {
  const trimmed = localValue.trim()
  if (!trimmed) return null
  return `${trimmed}:00+07:00`
}

export default function HaulPesananClient() {
  const { isSuperAdmin: authIsSuperAdmin } = useAuth()
  const currentHijriYear = getCurrentHijriYear()

  const [year, setYear] = useState(currentHijriYear)
  const [availableYears, setAvailableYears] = useState<number[]>([currentHijriYear])
  const [tab, setTab] = useState<TabKey>("all")
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")

  const [orders, setOrders] = useState<HaulOrder[]>([])
  const [stats, setStats] = useState<OrderStats | null>(null)
  const [settings, setSettings] = useState<HaulSettings>(() =>
    buildDefaultHaulSettings(currentHijriYear)
  )
  const [serverSuperAdmin, setServerSuperAdmin] = useState(false)
  const [dbMissing, setDbMissing] = useState(false)
  const [loading, setLoading] = useState(true)

  // Detail & action dialogs
  const [detailOrder, setDetailOrder] = useState<HaulOrder | null>(null)
  const [confirmCashOrder, setConfirmCashOrder] = useState<HaulOrder | null>(null)
  const [confirmingCash, setConfirmingCash] = useState(false)
  const [checkingCode, setCheckingCode] = useState<string | null>(null)
  const [cancellingCode, setCancellingCode] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)

  // Super Admin Settings Dialog
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState({
    price_per_arwah: 5000,
    is_open: false,
    allow_qris: true,
    allow_cash_booking: true,
    qris_expiry_minutes: 30,
    cash_deadline_local: "",
    max_pending_cash_per_phone: 2,
    qris_amount_strategy: "smart_plus" as QrisAmountStrategy,
    panitia_whatsapp: "6281247759998",
    announcement: "",
  })

  const canManageSettings = authIsSuperAdmin || serverSuperAdmin
  const isPastYear = year < currentHijriYear

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ year: String(year) })
      if (tab === "cash_pending") {
        params.set("status", "pending")
        params.set("method", "cash_panitia")
      } else if (tab === "qris_pending") {
        params.set("status", "pending")
        params.set("method", "qris")
      } else if (tab === "manual_review") {
        params.set("status", "manual_review")
      } else if (tab === "paid") {
        params.set("status", "paid")
      } else if (tab === "expired") {
        params.set("status", "expired")
      }
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
      }

      const res = await fetch(`/api/dashboard/haul/orders?${params.toString()}`, {
        cache: "no-store",
      })
      const json = (await res.json()) as {
        orders?: HaulOrder[]
        stats?: OrderStats
        settings?: HaulSettings
        availableYears?: number[]
        dbMissing?: boolean
        isSuperAdmin?: boolean
        error?: string
      }

      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat pesanan Haul")
      }

      setOrders(json.orders || [])
      if (json.stats) setStats(json.stats)
      if (json.settings) setSettings(json.settings)
      if (Array.isArray(json.availableYears) && json.availableYears.length > 0) {
        setAvailableYears(json.availableYears)
      }
      setDbMissing(Boolean(json.dbMissing))
      setServerSuperAdmin(Boolean(json.isSuperAdmin))
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat data pesanan"
      )
    } finally {
      setLoading(false)
    }
  }, [year, tab, debouncedSearch])

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      if (active) void fetchOrders()
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [fetchOrders])

  const handleQrDetected = useCallback(
    async (rawValue: string) => {
      setScannerOpen(false)
      const orderCode = extractHaulOrderCode(rawValue)
      if (!orderCode) {
        toast.error("QR tidak dikenali sebagai kode pesanan Haul Massal.")
        return
      }

      setSearch(orderCode)
      setTab("all")

      // Cari dulu di daftar yang sedang tampil
      let found = orders.find(
        (o) => o.order_code.toUpperCase() === orderCode.toUpperCase()
      )

      // Jika belum ada di list saat ini (karena filter/tab), ambil dari server
      if (!found) {
        try {
          const res = await fetch(
            `/api/dashboard/haul/orders?year=${encodeURIComponent(String(year))}&q=${encodeURIComponent(orderCode)}`,
            { cache: "no-store" }
          )
          const json = (await res.json()) as { orders?: HaulOrder[] }
          if (res.ok && Array.isArray(json.orders)) {
            found = json.orders.find(
              (o) => o.order_code.toUpperCase() === orderCode.toUpperCase()
            )
          }
        } catch {
          // Ditangani di bawah jika tetap tidak ditemukan
        }
      }

      if (!found) {
        toast.error(
          `Pesanan ${orderCode} tidak ditemukan pada periode ${year} H.`
        )
        return
      }

      if (
        found.payment_method === "cash_panitia" &&
        (found.payment_status === "pending" ||
          found.payment_status === "expired")
      ) {
        toast.success(`Pesanan ${found.order_code} ditemukan — siap konfirmasi tunai.`)
        setConfirmCashOrder(found)
      } else {
        toast.info(
          found.payment_status === "paid"
            ? `Pesanan ${found.order_code} sudah berstatus LUNAS.`
            : `Pesanan ${found.order_code} ditemukan.`
        )
        setDetailOrder(found)
      }
    },
    [orders, year]
  )

  const openSettingsModal = () => {
    setSettingsForm({
      price_per_arwah: settings.price_per_arwah,
      is_open: settings.is_open,
      allow_qris: settings.allow_qris,
      allow_cash_booking: settings.allow_cash_booking,
      qris_expiry_minutes: settings.qris_expiry_minutes,
      cash_deadline_local: isoToJakartaDatetimeLocal(settings.cash_deadline_at),
      max_pending_cash_per_phone: settings.max_pending_cash_per_phone,
      qris_amount_strategy: settings.qris_amount_strategy,
      panitia_whatsapp: settings.panitia_whatsapp || "6281247759998",
      announcement: settings.announcement || "",
    })
    setSettingsOpen(true)
  }

  const handleSaveSettings = async () => {
    setSavingSettings(true)
    try {
      const res = await fetch("/api/dashboard/haul/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hijri_year: year,
          price_per_arwah: Number(settingsForm.price_per_arwah),
          is_open: settingsForm.is_open,
          allow_qris: settingsForm.allow_qris,
          allow_cash_booking: settingsForm.allow_cash_booking,
          qris_expiry_minutes: Number(settingsForm.qris_expiry_minutes),
          cash_deadline_at: jakartaDatetimeLocalToIso(
            settingsForm.cash_deadline_local
          ),
          max_pending_cash_per_phone: Number(
            settingsForm.max_pending_cash_per_phone
          ),
          qris_amount_strategy: settingsForm.qris_amount_strategy,
          panitia_whatsapp: settingsForm.panitia_whatsapp.trim(),
          announcement: settingsForm.announcement.trim(),
        }),
      })
      const json = (await res.json()) as {
        settings?: HaulSettings
        error?: string
      }
      if (!res.ok) {
        throw new Error(json.error || "Gagal menyimpan pengaturan Haul")
      }
      if (json.settings) setSettings(json.settings)
      setSettingsOpen(false)
      toast.success(`Pengaturan Haul ${year} H tersimpan`)
      await fetchOrders()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan"
      )
    } finally {
      setSavingSettings(false)
    }
  }

  const handleConfirmCash = async () => {
    if (!confirmCashOrder || confirmingCash) return
    setConfirmingCash(true)
    try {
      const res = await fetch(
        `/api/dashboard/haul/orders/${encodeURIComponent(confirmCashOrder.order_code)}/confirm-cash`,
        { method: "POST" }
      )
      const json = (await res.json()) as { message?: string; error?: string }
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengonfirmasi tunai")
      }
      toast.success(json.message || "Pembayaran tunai disahkan LUNAS!")
      setConfirmCashOrder(null)
      if (detailOrder?.order_code === confirmCashOrder.order_code) {
        setDetailOrder(null)
      }
      await fetchOrders()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengonfirmasi tunai"
      )
    } finally {
      setConfirmingCash(false)
    }
  }

  const handleCheckQris = async (orderCode: string) => {
    setCheckingCode(orderCode)
    try {
      const res = await fetch(
        `/api/haul/orders/${encodeURIComponent(orderCode)}/check`,
        { method: "POST" }
      )
      const json = (await res.json()) as {
        promoted?: boolean
        order?: { payment_status: string }
        error?: string
      }
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengecek status ke GoBiz")
      }
      if (json.promoted || json.order?.payment_status === "paid") {
        toast.success(`Pesanan ${orderCode} LUNAS & masuk ke arsip Haul!`)
      } else {
        toast.info(
          `Status ${orderCode}: ${json.order?.payment_status ?? "pending"}`
        )
      }
      await fetchOrders()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal sinkronisasi GoBiz")
    } finally {
      setCheckingCode(null)
    }
  }

  const handleCancelOrder = async (orderCode: string) => {
    setCancellingCode(orderCode)
    try {
      const res = await fetch(
        `/api/dashboard/haul/orders/${encodeURIComponent(orderCode)}/cancel`,
        { method: "POST" }
      )
      const json = (await res.json()) as { error?: string }
      if (!res.ok) {
        throw new Error(json.error || "Gagal membatalkan pesanan")
      }
      toast.success(`Pesanan ${orderCode} dibatalkan`)
      setDetailOrder(null)
      await fetchOrders()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membatalkan")
    } finally {
      setCancellingCode(null)
    }
  }

  const tabs: Array<{ key: TabKey; label: string; badge?: number }> = [
    { key: "all", label: "Semua", badge: stats?.totalOrders },
    {
      key: "cash_pending",
      label: "Booking Tunai",
      badge: stats?.pendingCashCount,
    },
    {
      key: "qris_pending",
      label: "Menunggu QRIS",
      badge: stats?.pendingQrisCount,
    },
    {
      key: "manual_review",
      label: "Review Manual",
      badge: stats?.manualReviewCount,
    },
    {
      key: "paid",
      label: "Lunas",
      badge: (stats?.paidQrisCount ?? 0) + (stats?.paidCashCount ?? 0),
    },
    { key: "expired", label: "Kadaluarsa", badge: stats?.expiredCount },
  ]

  return (
    <DashLayout>
      <div className="space-y-4 pb-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Pesanan Mandiri Haul {year} H
              </h1>
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  isPastYear
                    ? "bg-secondary text-muted-foreground"
                    : settings.is_open
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-secondary text-muted-foreground"
                )}
              >
                {isPastYear
                  ? "Arsip Tahun Lalu"
                  : settings.is_open
                    ? "Pendaftaran Dibuka"
                    : "Pendaftaran Ditutup"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Kelola pendaftaran mandiri warga via QRIS & Booking Tunai Panitia.
              {settings.cash_deadline_at && (
                <>
                  {" "}
                  Batas tunai:{" "}
                  <strong className="text-foreground">
                    {formatDateTimeWib(settings.cash_deadline_at)}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={String(year)}
              onValueChange={(v) => setYear(Number(v))}
            >
              <SelectTrigger className="h-8 w-[112px] bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y} H
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setScannerOpen(true)}
              className="h-8 gap-1.5 text-xs"
            >
              <ScanLine className="size-3.5" />
              Scan QR
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => void fetchOrders()}
              disabled={loading}
              className="h-8 gap-1.5 text-xs"
            >
              <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
              Muat Ulang
            </Button>

            {!isPastYear && (
              <Link
                href="/haul-massal/daftar"
                target="_blank"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Form Warga
                <ArrowUpRight className="size-3.5" />
              </Link>
            )}

            {/* Hanya tampil untuk Super Admin pada tahun berjalan/terbaru */}
            {canManageSettings && !isPastYear && (
              <Button
                size="sm"
                onClick={openSettingsModal}
                className="h-8 gap-1.5 text-xs"
              >
                <Settings className="size-3.5" />
                Pengaturan Haul
              </Button>
            )}
          </div>
        </div>

        {dbMissing && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Tabel haul_orders & haul_settings belum ditemukan
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Jalankan skrip SQL di{" "}
                <code className="font-mono">sql-haul-mandiri.md</code> melalui
                Supabase SQL Editor terlebih dahulu.
              </p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        {stats && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Lunas via QRIS</span>
                <QrCode className="size-3.5 text-primary" />
              </div>
              <p className="mt-1 font-mono text-xl font-black text-foreground tabular-nums">
                {formatRupiah(stats.paidQrisTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.paidQrisCount} pesanan · {stats.paidQrisArwahs} arwah
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Lunas Tunai (Booking)</span>
                <Banknote className="size-3.5 text-emerald-600" />
              </div>
              <p className="mt-1 font-mono text-xl font-black text-foreground tabular-nums">
                {formatRupiah(stats.paidCashTotal)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.paidCashCount} pesanan · {stats.paidCashArwahs} arwah
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Antrean Belum Bayar</span>
                <Clock className="size-3.5 text-amber-600" />
              </div>
              <p className="mt-1 font-mono text-xl font-black text-foreground tabular-nums">
                {stats.pendingCashCount + stats.pendingQrisCount}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.pendingCashCount} tunai · {stats.pendingQrisCount} QRIS
                {stats.manualReviewCount > 0 && (
                  <span className="ml-1 font-semibold text-amber-700">
                    ({stats.manualReviewCount} review)
                  </span>
                )}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Arsip Arwah {year} H</span>
                <CheckCircle2 className="size-3.5 text-primary" />
              </div>
              <p className="mt-1 font-mono text-xl font-black text-foreground tabular-nums">
                {stats.totalArchiveArwahs.toLocaleString("id-ID")}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {stats.paidQrisArwahs + stats.paidCashArwahs} mandiri ·{" "}
                {stats.estimatedManualArwahs} input panitia
              </p>
            </div>
          </div>
        )}

        {/* Filter Tabs + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  tab === t.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{t.label}</span>
                {typeof t.badge === "number" && t.badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums",
                      tab === t.key
                        ? "bg-white/20 text-white"
                        : t.key === "manual_review"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-secondary text-foreground"
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama, WA, arwah..."
              className="h-8 bg-card pr-8 pl-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Kode & Waktu
                </TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Pengirim & WA
                </TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Arwah & Nominal
                </TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Metode & Status
                </TableHead>
                <TableHead className="h-9 text-right text-xs font-semibold text-foreground">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-12 text-center text-sm text-muted-foreground"
                  >
                    Memuat pesanan mandiri...
                  </TableCell>
                </TableRow>
              ) : orders.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-14 text-center text-sm text-muted-foreground"
                  >
                    Belum ada pesanan untuk filter ini.
                  </TableCell>
                </TableRow>
              ) : (
                orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="align-top">
                      <p className="font-mono text-xs font-bold text-foreground">
                        {order.order_code}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDateTimeWib(order.created_at)}
                      </p>
                    </TableCell>

                    <TableCell className="align-top">
                      <p className="text-xs font-semibold text-foreground">
                        {order.sender_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {order.sender_address}
                      </p>
                      <a
                        href={`https://wa.me/${order.sender_phone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline"
                      >
                        <MessageCircle className="size-3" />
                        {order.sender_phone}
                      </a>
                    </TableCell>

                    <TableCell className="align-top">
                      <p className="font-mono text-xs font-extrabold text-foreground tabular-nums">
                        {formatRupiah(order.total_amount)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {order.arwah_count} arwah
                        {order.unique_code !== 0 &&
                          ` (unik ${order.unique_code > 0 ? "+" : ""}${order.unique_code})`}
                      </p>
                    </TableCell>

                    <TableCell className="align-top">
                      <div className="flex flex-col items-start gap-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground">
                          {order.payment_method === "qris" ? (
                            <QrCode className="size-3 text-primary" />
                          ) : (
                            <Banknote className="size-3 text-emerald-600" />
                          )}
                          {order.payment_method === "qris"
                            ? "QRIS"
                            : "Tunai Panitia"}
                        </span>

                        {order.payment_status === "paid" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="size-2.5" />
                            LUNAS
                          </span>
                        )}
                        {order.payment_status === "pending" && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                              order.needs_manual_review
                                ? "bg-amber-200 text-amber-950"
                                : "bg-amber-100 text-amber-900"
                            )}
                          >
                            {order.needs_manual_review ? (
                              <AlertTriangle className="size-2.5" />
                            ) : (
                              <Clock className="size-2.5" />
                            )}
                            {order.needs_manual_review
                              ? "REVIEW MANUAL"
                              : "PENDING"}
                          </span>
                        )}
                        {(order.payment_status === "expired" ||
                          order.payment_status === "cancelled") && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            <XCircle className="size-2.5" />
                            {order.payment_status === "expired"
                              ? "KADALUARSA"
                              : "BATAL"}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="align-top text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {order.payment_method === "cash_panitia" &&
                          (order.payment_status === "pending" ||
                            order.payment_status === "expired") && (
                            <Button
                              size="sm"
                              onClick={() => setConfirmCashOrder(order)}
                              className="h-7 gap-1 px-2.5 text-[11px]"
                            >
                              <CheckCircle2 className="size-3" />
                              Terima Tunai
                            </Button>
                          )}

                        {order.payment_method === "qris" &&
                          (order.payment_status === "pending" ||
                            order.payment_status === "expired") && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={checkingCode === order.order_code}
                              onClick={() => void handleCheckQris(order.order_code)}
                              className="h-7 gap-1 px-2.5 text-[11px]"
                            >
                              {checkingCode === order.order_code ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <RefreshCw className="size-3" />
                              )}
                              Cek GoBiz
                            </Button>
                          )}

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDetailOrder(order)}
                          className="h-7 gap-1 px-2 text-[11px]"
                        >
                          <Eye className="size-3" />
                          Detail
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Modal Detail Pesanan */}
        <Dialog
          open={Boolean(detailOrder)}
          onOpenChange={(open) => {
            if (!open) setDetailOrder(null)
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            {detailOrder && (
              <>
                <DialogHeader>
                  <DialogTitle className="font-mono">
                    {detailOrder.order_code}
                  </DialogTitle>
                  <DialogDescription>
                    {detailOrder.sender_name} · {detailOrder.sender_address} · WA{" "}
                    {detailOrder.sender_phone}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/30 p-3">
                    <div>
                      <p className="text-muted-foreground">Metode / Status</p>
                      <p className="font-semibold text-foreground uppercase">
                        {detailOrder.payment_method === "qris"
                          ? "QRIS"
                          : "Tunai Panitia"}{" "}
                        · {detailOrder.payment_status}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Total Nominal</p>
                      <p className="font-mono text-sm font-extrabold text-primary tabular-nums">
                        {formatRupiah(detailOrder.total_amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Batas Waktu</p>
                      <p className="font-medium text-foreground">
                        {formatDateTimeWib(detailOrder.expires_at)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Terverifikasi</p>
                      <p className="truncate font-medium text-foreground">
                        {detailOrder.verified_by || "—"}
                      </p>
                    </div>
                    {detailOrder.gateway_trx_id && (
                      <div className="col-span-2">
                        <p className="text-muted-foreground">Gateway TRX ID</p>
                        <p className="font-mono text-foreground">
                          {detailOrder.gateway_trx_id}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border">
                    <div className="border-b border-border bg-secondary/40 px-3 py-2 font-semibold text-foreground">
                      Daftar Arwah ({detailOrder.items?.length ?? 0})
                    </div>
                    <ul className="max-h-52 divide-y divide-border overflow-y-auto">
                      {(detailOrder.items || []).map((item, idx) => (
                        <li
                          key={item.id}
                          className="flex justify-between gap-2 px-3 py-2"
                        >
                          <span className="font-medium text-foreground">
                            {idx + 1}. {item.arwah_name}
                          </span>
                          <span className="text-muted-foreground">
                            {item.arwah_address || "-"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <DialogFooter className="flex-wrap gap-2">
                  {detailOrder.payment_status === "pending" && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cancellingCode === detailOrder.order_code}
                      onClick={() => void handleCancelOrder(detailOrder.order_code)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      Batalkan
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link
                      href={`/haul-massal/pesanan/${detailOrder.order_code}`}
                      target="_blank"
                    >
                      Buka Halaman Warga
                      <ArrowUpRight className="ml-1 size-3.5" />
                    </Link>
                  </Button>
                  {detailOrder.payment_method === "cash_panitia" &&
                    (detailOrder.payment_status === "pending" ||
                      detailOrder.payment_status === "expired") && (
                      <Button
                        size="sm"
                        onClick={() => setConfirmCashOrder(detailOrder)}
                      >
                        <CheckCircle2 className="mr-1.5 size-3.5" />
                        Terima Tunai & Sahkan
                      </Button>
                    )}
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal Konfirmasi Terima Tunai */}
        <Dialog
          open={Boolean(confirmCashOrder)}
          onOpenChange={(open) => {
            if (!open && !confirmingCash) setConfirmCashOrder(null)
          }}
        >
          <DialogContent className="sm:max-w-md">
            {confirmCashOrder && (
              <>
                <DialogHeader>
                  <DialogTitle>Konfirmasi Terima Tunai?</DialogTitle>
                  <DialogDescription>
                    Pastikan Anda telah menerima uang tunai sesuai nominal di bawah ini. Data pengirim & seluruh arwah akan langsung masuk ke arsip resmi Haul Massal.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-emerald-900">Kode Booking</span>
                    <span className="font-mono font-bold text-emerald-950">
                      {confirmCashOrder.order_code}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-900">Pengirim</span>
                    <span className="font-semibold text-emerald-950">
                      {confirmCashOrder.sender_name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-900">Jumlah Arwah</span>
                    <span className="font-semibold text-emerald-950">
                      {confirmCashOrder.arwah_count} arwah
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-emerald-200 pt-2">
                    <span className="font-bold text-emerald-950">
                      Uang Tunai Diterima
                    </span>
                    <span className="font-mono text-base font-black text-emerald-800 tabular-nums">
                      {formatRupiah(confirmCashOrder.total_amount)}
                    </span>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setConfirmCashOrder(null)}
                    disabled={confirmingCash}
                  >
                    Batal
                  </Button>
                  <Button
                    onClick={handleConfirmCash}
                    disabled={confirmingCash}
                  >
                    {confirmingCash && (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    )}
                    Ya, Terima & Sahkan Lunas
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Modal Scanner QR Kartu Booking */}
        <QrScannerDialog
          open={scannerOpen}
          onOpenChange={setScannerOpen}
          onDetected={(raw) => void handleQrDetected(raw)}
        />

        {/* Modal Pengaturan Haul — KHUSUS SUPER ADMIN */}
        {canManageSettings && (
          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-primary" />
                  Pengaturan Haul Massal {year} H (Super Admin)
                </DialogTitle>
                <DialogDescription>
                  Atur status buka/tutup pendaftaran mandiri, tarif per arwah, metode bayar, dan batas tanggal & jam penyetoran tunai.
                </DialogDescription>
              </DialogHeader>

              <FieldGroup className="gap-4 py-2">
                <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/30 p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Buka Pendaftaran Mandiri
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Aktifkan agar warga bisa mengakses /haul-massal/daftar
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.is_open}
                    onChange={(e) =>
                      setSettingsForm((f) => ({
                        ...f,
                        is_open: e.target.checked,
                      }))
                    }
                    className="size-5 accent-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>Tarif per Arwah (Rp)</FieldLabel>
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      value={settingsForm.price_per_arwah}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          price_per_arwah: Number(e.target.value),
                        }))
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel>No. WA Panitia</FieldLabel>
                    <Input
                      value={settingsForm.panitia_whatsapp}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          panitia_whatsapp: e.target.value,
                        }))
                      }
                      placeholder="62812..."
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={settingsForm.allow_qris}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          allow_qris: e.target.checked,
                        }))
                      }
                      className="size-4 accent-primary"
                    />
                    <span>Aktifkan QRIS Otomatis</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={settingsForm.allow_cash_booking}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          allow_cash_booking: e.target.checked,
                        }))
                      }
                      className="size-4 accent-primary"
                    />
                    <span>Aktifkan Tunai Panitia</span>
                  </label>
                </div>

                {/* Batas Waktu Tunai (Tanggal & Jam Tetap) */}
                <div className="rounded-xl border border-primary/25 bg-primary/[0.03] p-3.5 space-y-3">
                  <Field>
                    <FieldLabel>
                      Batas Akhir Bayar Tunai ke Panitia (WIB)
                    </FieldLabel>
                    <Input
                      type="datetime-local"
                      value={settingsForm.cash_deadline_local}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          cash_deadline_local: e.target.value,
                        }))
                      }
                      className="bg-background"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Batas tanggal & jam tetap untuk seluruh booking tunai (bukan durasi dari waktu order). Jika sudah lewat, opsi tunai otomatis tertutup di form warga.
                    </p>
                  </Field>

                  <Field>
                    <FieldLabel>
                      Maks. Booking Tunai Belum Dibayar per No. WA
                    </FieldLabel>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={settingsForm.max_pending_cash_per_phone}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          max_pending_cash_per_phone: Number(e.target.value),
                        }))
                      }
                      className="bg-background"
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Hanya membatasi booking tunai yang masih pending (belum dibayar). Yang sudah lunas tidak dibatasi.
                    </p>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel>Expiry QRIS (menit)</FieldLabel>
                    <Input
                      type="number"
                      min={5}
                      max={1440}
                      value={settingsForm.qris_expiry_minutes}
                      onChange={(e) =>
                        setSettingsForm((f) => ({
                          ...f,
                          qris_expiry_minutes: Number(e.target.value),
                        }))
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Strategi Kode Unik QRIS</FieldLabel>
                    <Select
                      value={settingsForm.qris_amount_strategy}
                      onValueChange={(v) =>
                        setSettingsForm((f) => ({
                          ...f,
                          qris_amount_strategy: v as QrisAmountStrategy,
                        }))
                      }
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="smart_plus">
                          Smart Plus (+1 bila bentrok)
                        </SelectItem>
                        <SelectItem value="random_plus">
                          Random Plus (+1 s.d. +499)
                        </SelectItem>
                        <SelectItem value="smart_minus">Smart Minus</SelectItem>
                        <SelectItem value="random_minus">
                          Random Minus
                        </SelectItem>
                        <SelectItem value="exact">
                          Exact (tanpa kode unik)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field>
                  <FieldLabel>Pesan Info di Form Pendaftaran</FieldLabel>
                  <Textarea
                    rows={3}
                    value={settingsForm.announcement}
                    onChange={(e) =>
                      setSettingsForm((f) => ({
                        ...f,
                        announcement: e.target.value,
                      }))
                    }
                  />
                </Field>
              </FieldGroup>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSettingsOpen(false)}
                  disabled={savingSettings}
                >
                  Batal
                </Button>
                <Button onClick={handleSaveSettings} disabled={savingSettings}>
                  {savingSettings && (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  )}
                  Simpan Pengaturan
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </DashLayout>
  )
}
