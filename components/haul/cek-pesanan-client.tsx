"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  formatDateTimeWib,
  formatRupiah,
  RECENT_ORDERS_STORAGE_KEY,
  type HaulOrderPublicSummary,
} from "@/types/haul-order"
import { cn } from "@/lib/utils"
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  Search,
  Smartphone,
  XCircle,
} from "lucide-react"

function StatusBadge({
  status,
  needsManualReview,
}: {
  status: HaulOrderPublicSummary["payment_status"]
  needsManualReview: boolean
}) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        <CheckCircle2 className="size-3" />
        LUNAS
      </span>
    )
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
        <Clock className="size-3" />
        {needsManualReview ? "VERIFIKASI PANITIA" : "MENUNGGU BAYAR"}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
      <XCircle className="size-3" />
      {status === "expired" ? "KADALUARSA" : "DIBATALKAN"}
    </span>
  )
}

function OrderCard({ order }: { order: HaulOrderPublicSummary }) {
  return (
    <Link
      href={`/haul-massal/pesanan/${order.order_code}`}
      className="group block rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-extrabold text-foreground group-hover:text-primary">
              {order.order_code}
            </span>
            <StatusBadge
              status={order.payment_status}
              needsManualReview={order.needs_manual_review}
            />
          </div>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {order.sender_name}
          </p>
          <p className="text-xs text-muted-foreground">
            {order.sender_address} · WA {order.sender_phone_masked}
          </p>
        </div>

        <div className="text-right">
          <p className="font-mono text-base font-extrabold text-foreground tabular-nums">
            {formatRupiah(order.total_amount)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {order.arwah_count} arwah
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          {order.payment_method === "qris" ? (
            <QrCode className="size-3 text-primary" />
          ) : (
            <Banknote className="size-3 text-primary" />
          )}
          {order.payment_method === "qris" ? "QRIS Otomatis" : "Tunai Panitia"}
          {" · "}
          {formatDateTimeWib(order.created_at)}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-primary">
          {order.payment_status === "paid"
            ? "Lihat E-Kuitansi"
            : order.payment_status === "pending"
              ? "Lanjutkan Bayar"
              : "Lihat Detail"}
          <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  )
}

export default function CekPesananClient() {
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<HaulOrderPublicSummary[]>([])

  const [recentOrders, setRecentOrders] = useState<HaulOrderPublicSummary[]>([])

  useEffect(() => {
    let active = true
    try {
      const raw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY)
      const codes: string[] = raw ? JSON.parse(raw) : []
      if (codes.length === 0) return
      fetch(
        `/api/haul/orders/lookup?codes=${encodeURIComponent(codes.join(","))}`
      )
        .then((r) => (r.ok ? r.json() : { orders: [] }))
        .then((json: { orders?: HaulOrderPublicSummary[] }) => {
          if (active) setRecentOrders(json.orders || [])
        })
        .catch(() => {})
    } catch {}
    return () => {
      active = false
    }
  }, [])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) {
      setError("Masukkan Kode Pesanan atau Nomor WhatsApp lengkap.")
      return
    }
    setLoading(true)
    setError(null)
    setSearched(true)
    try {
      const res = await fetch(
        `/api/haul/orders/lookup?query=${encodeURIComponent(trimmed)}`
      )
      const json = (await res.json()) as {
        orders?: HaulOrderPublicSummary[]
        error?: string
      }
      if (!res.ok) {
        setError(json.error || "Gagal mencari pesanan.")
        setResults([])
        return
      }
      setResults(json.orders || [])
    } catch {
      setError("Gagal menghubungi server. Coba lagi.")
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/haul-massal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Kembali ke Haul Massal
        </Link>
        <Link
          href="/haul-massal/daftar"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          Daftar Arwah Baru
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div>
        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
          Pelacakan Mandiri
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Lacak Pesanan & E-Kuitansi
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Masukkan <strong>Kode Pesanan</strong> (contoh: <span className="font-mono">HL26-8F2K</span>) atau <strong>Nomor WhatsApp lengkap</strong> yang dipakai saat mendaftar untuk melihat semua riwayat pesanan Anda.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-border bg-card p-4 shadow-2xs"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Kode Pesanan (HL26-XXXX) atau No. WA (0812...)"
              className={cn("h-10 bg-background pl-9", error && "border-destructive")}
            />
          </div>
          <Button type="submit" disabled={loading} className="h-10 px-5">
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Cari Pesanan"
            )}
          </Button>
        </div>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </form>

      {/* Hasil Pencarian */}
      {searched && !loading && !error && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Hasil Pencarian ({results.length})
            </h2>
          </div>
          {results.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center">
              <p className="text-sm font-semibold text-foreground">
                Pesanan tidak ditemukan
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Pastikan Kode Pesanan atau Nomor WhatsApp lengkap sudah sesuai dengan yang dimasukkan saat mendaftar.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((order) => (
                <OrderCard key={order.order_code} order={order} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Pesanan Terakhir di HP Ini */}
      {recentOrders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase">
            <Smartphone className="size-3.5 text-primary" />
            <span>Pesanan Terakhir di HP Ini ({recentOrders.length})</span>
          </div>
          <div className="space-y-3">
            {recentOrders.map((order) => (
              <OrderCard key={order.order_code} order={order} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
