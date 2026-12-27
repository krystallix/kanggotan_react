"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import AutoComplete from "@/components/auto-complete"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getAddressDistinct,
  getArwahsNameDistinct,
} from "@/lib/supabase/queries-client"
import {
  arwahSchema,
  FORBIDDEN_GREETING_MESSAGE,
  hasForbiddenGreeting,
  haulFormSchema,
  stripGreetingFromList,
} from "@/types/haul"
import {
  DRAFT_STORAGE_KEY,
  formatDateTimeWib,
  formatRupiah,
  normalizeWhatsapp,
  RECENT_ORDERS_STORAGE_KEY,
  type HaulOrderPublicDetail,
  type HaulPaymentMethod,
  type HaulSettings,
  type PreviousSenderResult,
} from "@/types/haul-order"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookHeart,
  CheckCircle2,
  Clock,
  Copy,
  History,
  Loader2,
  MapPin,
  Plus,
  QrCode,
  Search,
  Trash2,
} from "lucide-react"

const GREETINGS = ["Bp.", "Ibu", "Sdr.", "Adik"] as const

type ArwahRow = {
  id: number
  greeting: string
  name: string
  address: string
}

type FieldErrors = {
  greeting?: string
  name?: string
  address?: string
  phone?: string
}

type DuplicateHit = {
  arwahName: string
  arwahAddress: string
  senderName: string
}

interface DaftarMandiriClientProps {
  settings: HaulSettings
  isRegistrationOpen: boolean
  isQrisOpen: boolean
  isCashOpen: boolean
}

function splitGreetingAndName(fullName: string): { greeting: string; name: string } {
  const trimmed = fullName.trim()
  const match = trimmed.match(/^(Bapak|Bp|Ibu|Sdr|Adik)\.?\s+(.+)$/i)
  if (!match) return { greeting: "Bp.", name: trimmed }
  const rawGreeting = match[1].toLowerCase()
  const rest = match[2].trim()
  if (rawGreeting === "ibu") return { greeting: "Ibu", name: rest }
  if (rawGreeting === "sdr") return { greeting: "Sdr.", name: rest }
  if (rawGreeting === "adik") return { greeting: "Adik", name: rest }
  return { greeting: "Bp.", name: rest }
}

export default function DaftarMandiriClient({
  settings,
  isRegistrationOpen,
  isQrisOpen,
  isCashOpen,
}: DaftarMandiriClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const reorderCode = searchParams.get("reorder")?.trim() || ""

  const nextIdRef = useRef(2)
  const [arwahsName, setArwahsName] = useState<string[]>([])
  const [addresses, setAddresses] = useState<string[]>([])

  const [sender, setSender] = useState({
    greeting: "Bp.",
    name: "",
    address: "",
    phone: "",
  })
  const [senderErrors, setSenderErrors] = useState<FieldErrors>({})

  const [arwahList, setArwahList] = useState<ArwahRow[]>([
    { id: 1, greeting: "Bp.", name: "", address: "" },
  ])
  const [arwahErrors, setArwahErrors] = useState<Record<number, FieldErrors>>({})
  const [autoCopyMakam, setAutoCopyMakam] = useState(true)

  const defaultMethod: HaulPaymentMethod = isQrisOpen ? "qris" : "cash_panitia"
  const [paymentMethod, setPaymentMethod] = useState<HaulPaymentMethod>(defaultMethod)

  // Modal Salin Tahun Lalu
  const [copyModalOpen, setCopyModalOpen] = useState(false)
  const [prevQuery, setPrevQuery] = useState("")
  const [prevLoading, setPrevLoading] = useState(false)
  const [prevResults, setPrevResults] = useState<PreviousSenderResult[]>([])

  // Modal Review + Soft Duplicate Warning
  const [reviewOpen, setReviewOpen] = useState(false)
  const [checkingDup, setCheckingDup] = useState(false)
  const [duplicates, setDuplicates] = useState<DuplicateHit[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)

  // Load autocomplete hints (makam & nama arwah)
  useEffect(() => {
    let active = true
    Promise.all([getArwahsNameDistinct(), getAddressDistinct()])
      .then(([aNames, addrList]) => {
        if (!active) return
        setArwahsName(stripGreetingFromList(aNames))
        setAddresses(addrList)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Prefill from ?reorder=CODE OR restore draft from localStorage
  useEffect(() => {
    let active = true
    if (reorderCode) {
      fetch(`/api/haul/orders/${encodeURIComponent(reorderCode)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { order?: HaulOrderPublicDetail } | null) => {
          if (!active || !json?.order) return
          const o = json.order
          const s = splitGreetingAndName(o.sender_name)
          setSender((prev) => ({
            ...prev,
            greeting: s.greeting,
            name: s.name,
            address: o.sender_address || "",
          }))
          if (o.items && o.items.length > 0) {
            setArwahList(
              o.items.map((item) => {
                const a = splitGreetingAndName(item.arwah_name)
                return {
                  id: nextIdRef.current++,
                  greeting: a.greeting,
                  name: a.name,
                  address: item.arwah_address || "",
                }
              })
            )
          }
          toast.info(`Data dari pesanan ${o.order_code} dimuat. Lengkapi nomor WA untuk mendaftar ulang.`)
        })
        .catch(() => {})
      return () => {
        active = false
      }
    }

    const timer = setTimeout(() => {
      if (!active) return
      try {
        const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
        if (!raw) return
        const parsed = JSON.parse(raw) as {
          sender?: typeof sender
          arwahList?: ArwahRow[]
        }
        if (parsed.sender && (parsed.sender.name || parsed.sender.phone)) {
          setSender(parsed.sender)
          setDraftRestored(true)
        }
        if (Array.isArray(parsed.arwahList) && parsed.arwahList.length > 0) {
          const maxId = Math.max(...parsed.arwahList.map((r) => r.id), 1)
          nextIdRef.current = maxId + 1
          setArwahList(parsed.arwahList)
        }
      } catch {}
    }, 0)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [reorderCode])

  // Auto-save draft to localStorage
  useEffect(() => {
    const hasContent =
      sender.name.trim() ||
      sender.address.trim() ||
      sender.phone.trim() ||
      arwahList.some((a) => a.name.trim() || a.address.trim())
    if (!hasContent) return
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ sender, arwahList })
        )
      } catch {}
    }, 400)
    return () => clearTimeout(timer)
  }, [sender, arwahList])

  // Debounced search for "Salin Data Tahun Lalu"
  useEffect(() => {
    if (!copyModalOpen) return
    const q = prevQuery.trim()
    if (q.length < 2) return
    const timer = setTimeout(async () => {
      setPrevLoading(true)
      try {
        const res = await fetch(
          `/api/haul/lookup-previous?q=${encodeURIComponent(q)}`
        )
        const json = (await res.json()) as { results?: PreviousSenderResult[] }
        setPrevResults(json.results || [])
      } catch {
        setPrevResults([])
      } finally {
        setPrevLoading(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [prevQuery, copyModalOpen])

  const subtotal = useMemo(
    () => arwahList.length * settings.price_per_arwah,
    [arwahList.length, settings.price_per_arwah]
  )

  const updateSender = (field: keyof typeof sender, value: string) => {
    setSender((prev) => ({ ...prev, [field]: value }))
    if (field === "name") {
      setSenderErrors((prev) => {
        const next = { ...prev }
        if (hasForbiddenGreeting(value)) next.name = FORBIDDEN_GREETING_MESSAGE
        else delete next.name
        return next
      })
      return
    }
    if (senderErrors[field]) {
      setSenderErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const updateArwah = (
    id: number,
    field: keyof Omit<ArwahRow, "id">,
    value: string
  ) => {
    setArwahList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    )
    if (field === "name") {
      setArwahErrors((prev) => {
        const next = { ...prev }
        const rowErr = { ...(next[id] || {}) }
        if (hasForbiddenGreeting(value)) {
          rowErr.name = FORBIDDEN_GREETING_MESSAGE
          next[id] = rowErr
        } else {
          delete rowErr.name
          if (Object.keys(rowErr).length === 0) delete next[id]
          else next[id] = rowErr
        }
        return next
      })
      return
    }
    if (arwahErrors[id]?.[field]) {
      setArwahErrors((prev) => {
        const next = { ...prev }
        const rowErr = { ...next[id] }
        delete rowErr[field]
        if (Object.keys(rowErr).length === 0) delete next[id]
        else next[id] = rowErr
        return next
      })
    }
  }

  const addArwahRows = useCallback(
    (count: number) => {
      setArwahList((prev) => {
        if (prev.length + count > 50) {
          toast.error("Maksimal 50 arwah dalam 1 pesanan")
          return prev
        }
        const lastRow = prev[prev.length - 1]
        const defaultAddress = autoCopyMakam
          ? lastRow?.address || sender.address || ""
          : ""
        const created: ArwahRow[] = Array.from({ length: count }, () => ({
          id: nextIdRef.current++,
          greeting: "Bp.",
          name: "",
          address: defaultAddress,
        }))
        return [...prev, ...created]
      })
    },
    [autoCopyMakam, sender.address]
  )

  const removeArwah = (id: number) => {
    setArwahList((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)))
    setArwahErrors((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const copyMakamToAll = (sourceAddress: string) => {
    const trimmed = sourceAddress.trim()
    if (!trimmed) {
      toast.info("Isi alamat terlebih dahulu")
      return
    }
    setArwahList((prev) => prev.map((item) => ({ ...item, address: trimmed })))
    toast.success(`Alamat makam "${trimmed}" diterapkan ke semua arwah`)
  }

  const applyPreviousSender = (item: PreviousSenderResult) => {
    const parsedSender = splitGreetingAndName(item.sender)
    setSender((prev) => ({
      ...prev,
      greeting: parsedSender.greeting,
      name: parsedSender.name,
      address: item.address || prev.address,
    }))
    setArwahList(
      item.arwahs.slice(0, 50).map((a) => {
        const parsedArwah = splitGreetingAndName(a.name)
        return {
          id: nextIdRef.current++,
          greeting: parsedArwah.greeting,
          name: parsedArwah.name,
          address: a.address || item.address || "",
        }
      })
    )
    setSenderErrors({})
    setArwahErrors({})
    setCopyModalOpen(false)
    toast.success(
      `Disalin ${item.arwahs.length} nama arwah dari data ${item.sender} (${item.hijri_year} H)`
    )
  }

  const clearDraft = () => {
    setSender({ greeting: "Bp.", name: "", address: "", phone: "" })
    setArwahList([{ id: nextIdRef.current++, greeting: "Bp.", name: "", address: "" }])
    setSenderErrors({})
    setArwahErrors({})
    setDraftRestored(false)
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {}
    toast.info("Formulir direset")
  }

  const validateAndOpenReview = async () => {
    const sErrors: FieldErrors = {}
    const senderCheck = haulFormSchema.safeParse({
      senderGreeting: sender.greeting,
      senderName: sender.name.trim(),
      senderAddress: sender.address.trim(),
    })

    if (!senderCheck.success) {
      senderCheck.error.issues.forEach((issue) => {
        const path = issue.path[0]
        if (path === "senderGreeting") sErrors.greeting = issue.message
        if (path === "senderName") sErrors.name = issue.message
        if (path === "senderAddress") sErrors.address = issue.message
      })
    }

    if (!normalizeWhatsapp(sender.phone)) {
      sErrors.phone = "Masukkan nomor WhatsApp yang valid (contoh: 081234567890)"
    }

    const aErrors: Record<number, FieldErrors> = {}
    arwahList.forEach((row) => {
      const check = arwahSchema.safeParse({
        greeting: row.greeting,
        name: row.name.trim(),
        address: row.address.trim(),
      })
      if (!check.success) {
        aErrors[row.id] = {}
        check.error.issues.forEach((issue) => {
          aErrors[row.id][issue.path[0] as keyof FieldErrors] = issue.message
        })
      }
    })

    setSenderErrors(sErrors)
    setArwahErrors(aErrors)

    if (Object.keys(sErrors).length > 0 || Object.keys(aErrors).length > 0) {
      toast.error("Periksa kembali kolom yang masih kosong atau belum valid")
      return
    }

    // Soft duplicate check untuk nama arwah di tahun berjalan
    setCheckingDup(true)
    setDuplicates([])
    try {
      const cap = (str: string) =>
        str.trim().replace(/\s+/g, " ").replace(/\b(\w)/g, (m) => m.toUpperCase())
      const formattedNames = arwahList.map((r) => cap(`${r.greeting} ${r.name}`))
      const res = await fetch("/api/haul/check-duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: formattedNames, hijriYear: settings.hijri_year }),
      })
      if (res.ok) {
        const json = (await res.json()) as { duplicates?: DuplicateHit[] }
        setDuplicates(json.duplicates || [])
      }
    } catch {
      // Non-blocking
    } finally {
      setCheckingDup(false)
      setReviewOpen(true)
    }
  }

  const handleConfirmSubmit = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      const res = await fetch("/api/haul/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderGreeting: sender.greeting,
          senderName: sender.name.trim(),
          senderAddress: sender.address.trim(),
          senderPhone: sender.phone.trim(),
          paymentMethod,
          arwahs: arwahList.map((row) => ({
            greeting: row.greeting,
            name: row.name.trim(),
            address: row.address.trim(),
          })),
        }),
      })

      const json = (await res.json()) as {
        success?: boolean
        orderCode?: string
        redirectUrl?: string
        error?: string
      }

      if (!res.ok || !json.orderCode) {
        throw new Error(json.error || "Gagal membuat pesanan Haul")
      }

      // Simpan kode pesanan ke localStorage HP warga agar muncul otomatis di /haul-massal/cek
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY)
        const existingRaw = localStorage.getItem(RECENT_ORDERS_STORAGE_KEY)
        const existing: string[] = existingRaw ? JSON.parse(existingRaw) : []
        const updated = [
          json.orderCode,
          ...existing.filter((c) => c !== json.orderCode),
        ].slice(0, 10)
        localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(updated))
      } catch {}

      toast.success(`Pesanan ${json.orderCode} berhasil dibuat!`)
      router.push(json.redirectUrl || `/haul-massal/pesanan/${json.orderCode}`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memproses pendaftaran"
      )
    } finally {
      setSubmitting(false)
    }
  }

  const canSubmitAny = isRegistrationOpen && (isQrisOpen || isCashOpen)

  return (
    <div className="mx-auto max-w-3xl pb-32">
      {/* Top navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/haul-massal"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Kembali ke Haul Massal
        </Link>
        <Link
          href="/haul-massal/cek"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Search className="size-3.5" />
          Lacak Pesanan
        </Link>
      </div>

      {/* Header */}
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold tracking-wide text-primary uppercase">
          Pendaftaran Mandiri · Haul Massal {settings.hijri_year} H
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Daftarkan Nama Arwah
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {settings.announcement}
        </p>

        {/* Info Chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
            <BookHeart className="size-3.5 text-primary" />
            {formatRupiah(settings.price_per_arwah)} / arwah
          </span>
          {settings.cash_deadline_at && isCashOpen && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Clock className="size-3.5 text-primary" />
              Batas tunai: {formatDateTimeWib(settings.cash_deadline_at)}
            </span>
          )}
        </div>
      </div>

      {!canSubmitAny ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center">
          <AlertCircle className="mx-auto mb-2 size-8 text-amber-700" />
          <h2 className="text-base font-bold text-amber-950">
            Pendaftaran Mandiri Sedang Ditutup
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-amber-900">
            Saat ini pendaftaran mandiri Haul Massal {settings.hijri_year} H belum dibuka atau sudah melewati batas waktu. Jika sudah pernah mendaftar, Anda tetap bisa melacak pesanan & mengunduh e-kuitansi.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/haul-massal">Lihat Arsip Haul</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/haul-massal/cek">Lacak Pesanan</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Quick Action: Salin Data Tahun Lalu */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/[0.04] p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <History className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Pernah ikut Haul tahun lalu?
                </p>
                <p className="text-xs text-muted-foreground">
                  Salin langsung daftar arwah tahun sebelumnya tanpa mengetik ulang.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCopyModalOpen(true)}
              className="shrink-0 border-primary/30 bg-card text-primary hover:bg-primary/5"
            >
              <History className="mr-1.5 size-3.5" />
              Salin Data Tahun Lalu
            </Button>
          </div>

          {draftRestored && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2 text-xs text-muted-foreground">
              <span>Draf ketikan terakhir di HP ini dipulihkan otomatis.</span>
              <button
                type="button"
                onClick={clearDraft}
                className="font-semibold text-destructive hover:underline"
              >
                Reset formulir
              </button>
            </div>
          )}

          {/* Section 1: Data Pengirim */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  1. Data Pengirim
                </h2>
                <p className="text-xs text-muted-foreground">
                  Tanpa login. Nomor WA digunakan untuk melacak pesanan & kuitansi.
                </p>
              </div>
              {sender.address.trim() && (
                <button
                  type="button"
                  onClick={() => copyMakamToAll(sender.address)}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Copy className="size-3" />
                  Samakan ke makam
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-[96px_1fr] gap-2.5">
                <Select
                  value={sender.greeting}
                  onValueChange={(v) => updateSender("greeting", v)}
                >
                  <SelectTrigger aria-label="Sapaan pengirim" className="h-9 bg-background">
                    <SelectValue placeholder="Sapaan" />
                  </SelectTrigger>
                  <SelectContent>
                    {GREETINGS.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div>
                  <Input
                    value={sender.name}
                    onChange={(e) => updateSender("name", e.target.value)}
                    placeholder="Nama Pengirim (tanpa Bp./Ibu)"
                    className={cn(
                      "h-9 bg-background",
                      senderErrors.name && "border-destructive"
                    )}
                  />
                  {senderErrors.name && (
                    <p className="mt-1 text-[11px] text-destructive">
                      {senderErrors.name}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <AutoComplete
                  id="daftar-sender-address"
                  data={addresses}
                  value={sender.address}
                  placeholder="Alamat / RT-RW Pengirim (mis. Kanggotan Lor RT 02)"
                  onValueChange={(v) => updateSender("address", v)}
                  className={cn(
                    "bg-background",
                    senderErrors.address && "border-destructive"
                  )}
                />
                {senderErrors.address && (
                  <p className="mt-1 text-[11px] text-destructive">
                    {senderErrors.address}
                  </p>
                )}
              </div>

              <div>
                <Input
                  type="tel"
                  inputMode="tel"
                  value={sender.phone}
                  onChange={(e) => updateSender("phone", e.target.value)}
                  placeholder="Nomor WhatsApp aktif (contoh: 081234567890)"
                  className={cn(
                    "h-9 bg-background",
                    senderErrors.phone && "border-destructive"
                  )}
                />
                {senderErrors.phone ? (
                  <p className="mt-1 text-[11px] text-destructive">
                    {senderErrors.phone}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Nomor WA dijaga privasinya dan tidak ditampilkan di daftar publik.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Section 2: Daftar Arwah */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h2 className="text-sm font-bold text-foreground">
                  2. Daftar Nama Arwah
                </h2>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary tabular-nums">
                  {arwahList.length} arwah
                </span>
              </div>

              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none">
                <input
                  type="checkbox"
                  checked={autoCopyMakam}
                  onChange={(e) => setAutoCopyMakam(e.target.checked)}
                  className="size-3.5 accent-primary"
                />
                <span>Otomatis samakan makam</span>
              </label>
            </div>

            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {arwahList.map((arwah, index) => {
                  const rowErr = arwahErrors[arwah.id]
                  return (
                    <motion.div
                      key={arwah.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.14 } }}
                      transition={{ duration: 0.18 }}
                      className={cn(
                        "space-y-2.5 rounded-xl border p-3.5",
                        rowErr
                          ? "border-destructive/50 bg-destructive/[0.02]"
                          : "border-border/80 bg-secondary/25"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          Arwah #{index + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          {!arwah.address.trim() && sender.address.trim() && (
                            <button
                              type="button"
                              onClick={() =>
                                updateArwah(arwah.id, "address", sender.address)
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                            >
                              <MapPin className="size-3" />
                              Sama dgn pengirim
                            </button>
                          )}
                          {arwahList.length > 1 && arwah.address.trim() && (
                            <button
                              type="button"
                              onClick={() => copyMakamToAll(arwah.address)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary"
                            >
                              <Copy className="size-3" />
                              Samakan semua
                            </button>
                          )}
                          {arwahList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeArwah(arwah.id)}
                              aria-label={`Hapus arwah ${index + 1}`}
                              className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-[96px_1fr] gap-2.5">
                        <Select
                          value={arwah.greeting}
                          onValueChange={(v) =>
                            updateArwah(arwah.id, "greeting", v)
                          }
                        >
                          <SelectTrigger
                            aria-label={`Sapaan arwah ${index + 1}`}
                            className="h-9 bg-background"
                          >
                            <SelectValue placeholder="Sapaan" />
                          </SelectTrigger>
                          <SelectContent>
                            {GREETINGS.map((g) => (
                              <SelectItem key={g} value={g}>
                                {g}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div>
                          <AutoComplete
                            data={arwahsName}
                            value={arwah.name}
                            placeholder="Nama Arwah"
                            onValueChange={(v) =>
                              updateArwah(arwah.id, "name", v)
                            }
                            className={cn(
                              "bg-background",
                              rowErr?.name && "border-destructive"
                            )}
                          />
                          {rowErr?.name && (
                            <p className="mt-1 text-[11px] text-destructive">
                              {rowErr.name}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <AutoComplete
                          data={addresses}
                          value={arwah.address}
                          placeholder="Alamat Makam (mis. Makam Kanggotan)"
                          onValueChange={(v) =>
                            updateArwah(arwah.id, "address", v)
                          }
                          className={cn(
                            "bg-background",
                            rowErr?.address && "border-destructive"
                          )}
                        />
                        {rowErr?.address && (
                          <p className="mt-1 text-[11px] text-destructive">
                            {rowErr.address}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addArwahRows(1)}
                className="h-8 gap-1.5 text-xs"
              >
                <Plus className="size-3.5" />
                Tambah arwah
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => addArwahRows(3)}
                className="h-8 px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground"
              >
                +3
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => addArwahRows(5)}
                className="h-8 px-2.5 font-mono text-xs text-muted-foreground hover:text-foreground"
              >
                +5
              </Button>
            </div>
          </section>

          {/* Section 3: Pilih Metode Pembayaran */}
          <section className="rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <h2 className="mb-1 text-sm font-bold text-foreground">
              3. Pilih Metode Pembayaran
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Pilih pembayaran QRIS otomatis atau setor tunai langsung ke panitia.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {isQrisOpen && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod("qris")}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all",
                    paymentMethod === "qris"
                      ? "border-primary bg-primary/[0.04] ring-2 ring-primary/20"
                      : "border-border bg-background hover:border-foreground/25"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <QrCode className="size-4" />
                    </span>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      Verifikasi Otomatis
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      QRIS (E-Wallet / M-Banking)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Bayar via DANA, GoPay, OVO, ShopeePay, BRImo, BSI, BCA, Mandiri. Lunas otomatis & langsung masuk daftar haul.
                    </p>
                  </div>
                </button>
              )}

              {isCashOpen && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash_panitia")}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all",
                    paymentMethod === "cash_panitia"
                      ? "border-primary bg-primary/[0.04] ring-2 ring-primary/20"
                      : "border-border bg-background hover:border-foreground/25"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-foreground">
                      <Banknote className="size-4" />
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      Setor di Posko
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      Bayar Tunai ke Panitia
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Dapatkan Kartu Kode Booking, lalu serahkan uang tunai pas ke panitia
                      {settings.cash_deadline_at
                        ? ` sebelum ${formatDateTimeWib(settings.cash_deadline_at)}`
                        : ""}
                      .
                    </p>
                  </div>
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sticky Bottom Summary Bar */}
      {canSubmitAny && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur-lg">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                {arwahList.length} Arwah × {formatRupiah(settings.price_per_arwah)}
              </p>
              <p className="font-mono text-lg font-extrabold text-foreground tabular-nums">
                {formatRupiah(subtotal)}
                {paymentMethod === "qris" && (
                  <span className="ml-1.5 font-sans text-[11px] font-normal text-muted-foreground">
                    + kode unik
                  </span>
                )}
              </p>
            </div>
            <Button
              type="button"
              onClick={validateAndOpenReview}
              disabled={checkingDup}
              className="gap-1.5 px-5"
            >
              {checkingDup ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  Lanjut Review
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Dialog: Salin Data Tahun Lalu */}
      <Dialog open={copyModalOpen} onOpenChange={setCopyModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Salin Data Tahun Lalu</DialogTitle>
            <DialogDescription>
              Ketik nama pengirim pada Haul tahun sebelumnya untuk menyalin daftar arwah secara otomatis.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={prevQuery}
                onChange={(e) => {
                  const val = e.target.value
                  setPrevQuery(val)
                  if (val.trim().length < 2) setPrevResults([])
                }}
                placeholder="Ketik minimal 2 huruf nama pengirim..."
                className="pl-9"
              />
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {prevLoading ? (
                <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Mencari arsip tahun sebelumnya...
                </div>
              ) : prevQuery.trim().length < 2 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Contoh: ketik &ldquo;Suparman&rdquo; atau &ldquo;Siti&rdquo;
                </p>
              ) : prevResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  Data tidak ditemukan di arsip tahun sebelumnya.
                </p>
              ) : (
                prevResults.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border bg-card p-3 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {item.sender}
                          <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                            Haul {item.hijri_year} H
                          </span>
                        </p>
                        {item.address && (
                          <p className="text-xs text-muted-foreground">
                            {item.address}
                          </p>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => applyPreviousSender(item)}
                        className="h-7 shrink-0 text-xs"
                      >
                        Salin ({item.arwahs.length})
                      </Button>
                    </div>
                    <ul className="mt-2 space-y-0.5 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                      {item.arwahs.slice(0, 4).map((a, idx) => (
                        <li key={idx} className="truncate">
                          {idx + 1}. {a.name}
                          {a.address ? ` — ${a.address}` : ""}
                        </li>
                      ))}
                      {item.arwahs.length > 4 && (
                        <li className="text-[11px] font-medium text-primary">
                          +{item.arwahs.length - 4} nama arwah lainnya
                        </li>
                      )}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Review & Konfirmasi Sebelum Bayar */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Periksa Ulang Data Pendaftaran</DialogTitle>
            <DialogDescription>
              Pastikan ejaan nama pengirim, nama arwah, dan makam sudah benar karena akan dibacakan saat Haul Massal.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1 text-sm">
            {duplicates.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">
                      Catatan: Beberapa nama arwah sudah terdaftar tahun ini
                    </p>
                    <ul className="mt-1 space-y-0.5 text-amber-900">
                      {duplicates.map((d, i) => (
                        <li key={i}>
                          • <strong>{d.arwahName}</strong> (didaftarkan oleh {d.senderName})
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1.5 text-[11px] text-amber-800">
                      Anda tetap boleh melanjutkan jika ingin ikut mendoakan dari keluarga Anda.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border bg-secondary/30 p-3.5 text-xs">
              <p className="font-semibold text-foreground">
                {sender.greeting} {sender.name}
              </p>
              <p className="text-muted-foreground">{sender.address}</p>
              <p className="mt-1 font-mono text-muted-foreground">
                WA: {sender.phone}
              </p>
            </div>

            <div className="rounded-xl border border-border">
              <div className="border-b border-border bg-secondary/40 px-3.5 py-2 text-xs font-semibold text-foreground">
                Daftar Arwah ({arwahList.length})
              </div>
              <ul className="max-h-52 divide-y divide-border overflow-y-auto text-xs">
                {arwahList.map((row, idx) => (
                  <li
                    key={row.id}
                    className="flex items-start justify-between gap-3 px-3.5 py-2"
                  >
                    <span className="font-medium text-foreground">
                      {idx + 1}. {row.greeting} {row.name}
                    </span>
                    <span className="shrink-0 text-right text-muted-foreground">
                      {row.address}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Metode Pembayaran</span>
                <span className="font-semibold text-foreground">
                  {paymentMethod === "qris"
                    ? "QRIS Otomatis"
                    : "Bayar Tunai ke Panitia"}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                <span className="font-semibold text-foreground">Total Biaya</span>
                <span className="font-mono text-base font-extrabold text-primary tabular-nums">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {paymentMethod === "qris" && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Sistem dapat menambahkan kode unik kecil (mis. +Rp 1–499) untuk verifikasi otomatis. Kode unik ikut masuk ke kas/infaq Haul.
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewOpen(false)}
              disabled={submitting}
            >
              Periksa Lagi
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSubmit}
              disabled={submitting}
              className="gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4" />
                  {paymentMethod === "qris"
                    ? "Buat QRIS Pembayaran"
                    : "Buat Kartu Booking Tunai"}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
