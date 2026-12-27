"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import QrCanvas from "@/components/haul/qr-canvas"
import { Button } from "@/components/ui/button"
import {
  formatDateTimeWib,
  formatRupiah,
  RECENT_ORDERS_STORAGE_KEY,
  type HaulOrderPublicDetail,
} from "@/types/haul-order"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react"

interface PesananDetailClientProps {
  initialOrder: HaulOrderPublicDetail
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00"
  const totalSec = Math.floor(msRemaining / 1000)
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export default function PesananDetailClient({
  initialOrder,
}: PesananDetailClientProps) {
  const [order, setOrder] = useState<HaulOrderPublicDetail>(initialOrder)
  const [checking, setChecking] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [downloadingCard, setDownloadingCard] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  const qrDownloadRef = useRef<((filename: string) => void) | null>(null)
  const receiptCardRef = useRef<HTMLDivElement>(null)
  const cashCardRef = useRef<HTMLDivElement>(null)

  // Simpan order_code di localStorage HP warga agar muncul di /haul-massal/cek
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY)
      const list: string[] = raw ? JSON.parse(raw) : []
      if (!list.includes(order.order_code)) {
        const next = [order.order_code, ...list].slice(0, 10)
        localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(next))
      }
    } catch {}
  }, [order.order_code])

  // Countdown tick untuk status pending
  useEffect(() => {
    if (order.payment_status !== "pending") return
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [order.payment_status])

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!silent) setChecking(true)
      try {
        const res = await fetch(
          `/api/haul/orders/${encodeURIComponent(order.order_code)}/check`,
          { method: "POST" }
        )
        const json = (await res.json()) as {
          order?: HaulOrderPublicDetail
          promoted?: boolean
          error?: string
        }
        if (!res.ok) {
          if (!silent) {
            toast.error(json.error || "Gagal memeriksa status pembayaran")
          }
          return
        }
        if (json.order) {
          const prevStatus = order.payment_status
          setOrder(json.order)
          if (json.order.payment_status === "paid" && prevStatus !== "paid") {
            toast.success(
              "Pembayaran diterima! Data arwah resmi masuk daftar Haul Massal."
            )
          } else if (!silent) {
            if (json.order.payment_status === "paid") {
              toast.success("Pesanan sudah berstatus LUNAS.")
            } else if (json.order.needs_manual_review) {
              toast.info(
                "Pembayaran sedang dalam verifikasi manual panitia. Mohon tunggu sebentar."
              )
            } else {
              toast.info("Pembayaran belum terdeteksi. Coba cek lagi dalam beberapa detik.")
            }
          }
        }
      } catch {
        if (!silent) toast.error("Gagal menghubungi server. Coba lagi.")
      } finally {
        if (!silent) setChecking(false)
      }
    },
    [order.order_code, order.payment_status]
  )

  // Auto-polling tiap 7 detik saat status pending QRIS
  useEffect(() => {
    if (order.payment_status !== "pending" || order.payment_method !== "qris") {
      return
    }
    const timer = setInterval(() => {
      void checkStatus(true)
    }, 7000)
    return () => clearInterval(timer)
  }, [order.payment_status, order.payment_method, checkStatus])

  const handleSwitchToQris = async () => {
    if (switching) return
    setSwitching(true)
    try {
      const res = await fetch(
        `/api/haul/orders/${encodeURIComponent(order.order_code)}/switch-qris`,
        { method: "POST" }
      )
      const json = (await res.json()) as {
        order?: HaulOrderPublicDetail
        error?: string
      }
      if (!res.ok || !json.order) {
        throw new Error(json.error || "Gagal beralih ke pembayaran QRIS")
      }
      setOrder(json.order)
      toast.success("QRIS pembayaran berhasil dibuat!")
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengalihkan ke QRIS"
      )
    } finally {
      setSwitching(false)
    }
  }

  const handleDownloadNodePng = async (
    node: HTMLDivElement | null,
    filename: string
  ) => {
    if (!node || downloadingCard) return
    setDownloadingCard(true)
    try {
      const { toPng } = await import("html-to-image")
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      })
      const a = document.createElement("a")
      a.href = dataUrl
      a.download = filename
      a.click()
      toast.success(`Berhasil mengunduh ${filename}`)
    } catch {
      toast.error("Gagal menyimpan gambar. Anda bisa screenshot halaman ini.")
    } finally {
      setDownloadingCard(false)
    }
  }

  const handleCopy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text)
    toast.success(`${label} disalin`)
  }

  const msRemaining = new Date(order.expires_at).getTime() - nowMs
  const panitiaWaDigits = order.panitia_whatsapp.replace(/\D/g, "") || "6281247759998"
  const correctionWaUrl = `https://wa.me/${panitiaWaDigits}?text=${encodeURIComponent(
    `Assalamu'alaikum Panitia Haul Massal,\nSaya ingin mengajukan koreksi ejaan nama pada pesanan:\n• Kode Pesanan: ${order.order_code}\n• Pengirim: ${order.sender_name}\n\nBagian yang perlu dikoreksi:\n`
  )}`
  const shareWaText = encodeURIComponent(
    `E-Kuitansi Haul Massal ${order.hijri_year} H Masjid At-Ta'awun Kanggotan Lor\nKode: ${order.order_code}\nPengirim: ${order.sender_name}\nJumlah Arwah: ${order.arwah_count} (${formatRupiah(order.total_amount)})\nStatus: LUNAS\n\nCek kuitansi: ${typeof window !== "undefined" ? window.location.href : ""}`
  )

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Top Nav */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/haul-massal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Daftar Haul Massal
        </Link>
        <Link
          href="/haul-massal/cek"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
        >
          <Search className="size-3.5" />
          Lacak Pesanan Lain
        </Link>
      </div>

      {/* STATE 1: PENDING QRIS */}
      {order.payment_status === "pending" && order.payment_method === "qris" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary/[0.04] px-5 py-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <QrCode className="size-3.5" />
                Menunggu Pembayaran QRIS
              </span>
              <h1 className="mt-0.5 font-mono text-lg font-extrabold text-foreground">
                {order.order_code}
              </h1>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-right">
              <p className="text-[10px] font-medium text-amber-800 uppercase">
                Sisa Waktu
              </p>
              <p className="font-mono text-sm font-extrabold text-amber-950 tabular-nums">
                {formatCountdown(msRemaining)}
              </p>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {order.needs_manual_review && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Sedang Diverifikasi Panitia</p>
                  <p className="mt-0.5 text-amber-900">
                    Pembayaran dengan nominal yang sama terdeteksi dan sedang dikonfirmasi panitia. Mohon tunggu beberapa menit tanpa melakukan transfer ulang.
                  </p>
                </div>
              </div>
            )}

            {/* Nominal Pas */}
            <div className="rounded-xl border border-primary/25 bg-primary/[0.03] p-4 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                Total Bayar (Nominal Pas)
              </p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <p className="font-mono text-3xl font-black tracking-tight text-foreground tabular-nums">
                  {formatRupiah(order.total_amount)}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy(String(order.total_amount), "Nominal")}
                  aria-label="Salin nominal"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
              {order.unique_code !== 0 && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Termasuk kode unik{" "}
                  <strong className="font-mono text-foreground">
                    {order.unique_code > 0 ? `+Rp ${order.unique_code}` : `-Rp ${Math.abs(order.unique_code)}`}
                  </strong>{" "}
                  untuk verifikasi otomatis (ikut masuk ke kas/infaq Haul).
                </p>
              )}
            </div>

            {/* Embedded QRIS */}
            {order.gateway_dynamic_qris && (
              <div className="flex flex-col items-center gap-3">
                <div className="rounded-2xl border border-border bg-white p-3 shadow-xs">
                  <QrCanvas
                    value={order.gateway_dynamic_qris}
                    size={240}
                    onReadyDownload={(fn) => {
                      qrDownloadRef.current = fn
                    }}
                  />
                </div>
                <p className="max-w-sm text-center text-xs text-muted-foreground">
                  Scan QRIS ini menggunakan <strong>DANA, GoPay, OVO, ShopeePay, BRImo, BSI, BCA, Mandiri</strong>, atau aplikasi QRIS lainnya. Nominal sudah terisi otomatis.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      qrDownloadRef.current?.(`QRIS-${order.order_code}`)
                    }
                    className="gap-1.5"
                  >
                    <Download className="size-3.5" />
                    Download QRIS
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void checkStatus(false)}
                    disabled={checking}
                    className="gap-1.5"
                  >
                    {checking ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                    Saya Sudah Bayar
                  </Button>
                </div>
              </div>
            )}

            <p className="text-center text-[11px] text-muted-foreground">
              Halaman ini otomatis mengecek pembayaran setiap beberapa detik. Batas bayar:{" "}
              <span className="font-medium text-foreground">
                {formatDateTimeWib(order.expires_at)}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* STATE 2: PENDING CASH PANITIA */}
      {order.payment_status === "pending" &&
        order.payment_method === "cash_panitia" && (
          <div className="space-y-4">
            <div
              ref={cashCardRef}
              className="overflow-hidden rounded-2xl border border-border bg-white text-slate-900 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-emerald-50/70 px-5 py-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <Banknote className="size-3.5" />
                    Kartu Booking Bayar Tunai ke Panitia
                  </span>
                  <h1 className="mt-0.5 font-mono text-2xl font-black tracking-tight text-slate-900">
                    {order.order_code}
                  </h1>
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                  BELUM DIBAYAR
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                  <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2">
                    <QrCanvas value={order.order_code} size={140} />
                  </div>
                  <div className="w-full space-y-2 text-center sm:text-left">
                    <p className="text-xs font-medium text-slate-500">
                      Tunjukkan kode/QR ini kepada panitia Haul Massal saat menyetor uang tunai:
                    </p>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">
                        Total Tunai Pas ({order.arwah_count} arwah)
                      </p>
                      <p className="font-mono text-2xl font-black text-emerald-700 tabular-nums">
                        {formatRupiah(order.total_amount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-xs text-amber-800 sm:justify-start">
                      <Clock className="size-3.5 shrink-0" />
                      <span>
                        Batas setor tunai:{" "}
                        <strong>{formatDateTimeWib(order.expires_at)}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 text-xs">
                  <p className="font-bold text-slate-900">{order.sender_name}</p>
                  <p className="text-slate-600">{order.sender_address}</p>
                  <p className="mt-1 font-mono text-slate-500">
                    WA: {order.sender_phone_masked}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCopy(order.order_code, "Kode Booking")}
                className="gap-1.5"
              >
                <Copy className="size-3.5" />
                Salin Kode
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadingCard}
                onClick={() =>
                  void handleDownloadNodePng(
                    cashCardRef.current,
                    `Booking-Haul-${order.order_code}.png`
                  )
                }
                className="gap-1.5"
              >
                {downloadingCard ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Download Kartu Booking
              </Button>
              {order.allow_switch_to_qris && (
                <Button
                  type="button"
                  size="sm"
                  disabled={switching}
                  onClick={handleSwitchToQris}
                  className="gap-1.5"
                >
                  {switching ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <QrCode className="size-3.5" />
                  )}
                  Ubah ke Bayar QRIS
                </Button>
              )}
            </div>
          </div>
        )}

      {/* STATE 3: PAID (E-KUITANSI RESMI) */}
      {order.payment_status === "paid" && (
        <div className="space-y-4">
          <div
            ref={receiptCardRef}
            className="overflow-hidden rounded-2xl border border-emerald-200 bg-white text-slate-900 shadow-sm"
          >
            <div className="bg-emerald-700 px-5 py-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-emerald-100 uppercase">
                    E-Kuitansi Resmi · Masjid At-Ta&apos;awun Kanggotan Lor
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold">
                    Haul Massal {order.hijri_year} H
                  </h1>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white">
                  <CheckCircle2 className="size-3.5" />
                  LUNAS
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-emerald-100">
                <span>Kode: {order.order_code}</span>
                <span>Lunas: {formatDateTimeWib(order.paid_at)}</span>
              </div>
            </div>

            <div className="space-y-4 p-5 text-sm">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[11px] text-slate-500">Pengirim</p>
                  <p className="font-bold text-slate-900">{order.sender_name}</p>
                  <p className="text-slate-600">{order.sender_address}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">Pembayaran</p>
                  <p className="font-mono text-base font-extrabold text-emerald-700 tabular-nums">
                    {formatRupiah(order.total_amount)}
                  </p>
                  <p className="text-slate-600">
                    {order.payment_method === "qris"
                      ? "QRIS Otomatis"
                      : "Tunai via Panitia"}{" "}
                    · {order.arwah_count} arwah
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-slate-700 uppercase">
                  Daftar Nama Arwah Terdaftar ({order.items.length})
                </p>
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        <th className="w-9 px-3 py-2 font-semibold">No</th>
                        <th className="px-3 py-2 font-semibold">Nama Arwah</th>
                        <th className="px-3 py-2 font-semibold">Makam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item, idx) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2 font-mono text-slate-500">
                            {idx + 1}.
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {item.arwah_name}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {item.arwah_address || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="border-t border-dashed border-slate-200 pt-3 text-center text-[11px] text-slate-500">
                Jazakumullahu khairan. Semoga amal ibadah dan doa untuk para leluhur diterima Allah SWT.
              </p>
            </div>
          </div>

          {/* Receipt Actions */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={downloadingCard}
              onClick={() =>
                void handleDownloadNodePng(
                  receiptCardRef.current,
                  `Kuitansi-Haul-${order.order_code}.png`
                )
              }
              className="gap-1.5"
            >
              {downloadingCard ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              Download E-Kuitansi (PNG)
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a
                href={`https://wa.me/?text=${shareWaText}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="size-3.5" />
                Bagikan WA
              </a>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link
                href={`/haul-massal?year=${order.hijri_year}&search=${encodeURIComponent(order.sender_name)}`}
              >
                <ExternalLink className="size-3.5" />
                Lihat di Arsip Publik
              </Link>
            </Button>
          </div>

          <div className="rounded-xl border border-border bg-secondary/30 p-3.5 text-center text-xs text-muted-foreground">
            Menemukan salah ketik ejaan nama arwah atau makam?{" "}
            <a
              href={correctionWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline"
            >
              Ajukan koreksi gratis ke WhatsApp Panitia →
            </a>
          </div>
        </div>
      )}

      {/* STATE 4: EXPIRED OR CANCELLED */}
      {(order.payment_status === "expired" ||
        order.payment_status === "cancelled") && (
        <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
          <XCircle className="mx-auto mb-2 size-10 text-muted-foreground/70" />
          <h1 className="text-lg font-extrabold text-foreground">
            {order.payment_status === "expired"
              ? "Pesanan Kadaluarsa"
              : "Pesanan Dibatalkan"}
          </h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {order.order_code} · {order.sender_name} ({order.arwah_count} arwah)
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
            {order.payment_status === "expired"
              ? "Batas waktu pembayaran telah berakhir sehingga data belum masuk ke daftar Haul Massal. Jika Anda terlanjur membayar QRIS dari screenshot, klik Cek Ulang."
              : "Pesanan ini telah dibatalkan."}
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {order.payment_status === "expired" &&
              order.payment_method === "qris" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={checking}
                  onClick={() => void checkStatus(false)}
                  className="gap-1.5"
                >
                  {checking ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="size-3.5" />
                  )}
                  Saya Sudah Terlanjur Bayar (Cek Ulang)
                </Button>
              )}
            <Button asChild size="sm" className="gap-1.5">
              <Link
                href={`/haul-massal/daftar?reorder=${encodeURIComponent(order.order_code)}`}
              >
                <RotateCcw className="size-3.5" />
                Buat Pesanan Ulang
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* Ringkasan Daftar Arwah (tampil untuk non-paid karena paid sudah ada di E-Kuitansi) */}
      {order.payment_status !== "paid" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3 text-xs">
            <span className="font-semibold text-foreground">
              Daftar Arwah ({order.items.length})
            </span>
            <span className="text-muted-foreground">
              Pengirim: <strong className="text-foreground">{order.sender_name}</strong>
            </span>
          </div>
          <ul className="divide-y divide-border text-xs">
            {order.items.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 px-4 py-2.5"
              >
                <span className="font-medium text-foreground">
                  {idx + 1}. {item.arwah_name}
                </span>
                <span className="shrink-0 text-right text-muted-foreground">
                  {item.arwah_address || "-"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
