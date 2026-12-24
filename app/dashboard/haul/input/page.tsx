"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import AutoComplete from "@/components/auto-complete"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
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
  getAddressDistinct,
  getArwahsNameDistinct,
  getSendersNameDistinct,
  insertDataHaul,
} from "@/lib/supabase/queries-client"
import {
  arwahSchema,
  FORBIDDEN_GREETING_MESSAGE,
  hasForbiddenGreeting,
  haulFormSchema,
  stripGreetingFromList,
} from "@/types/haul"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import {
  ArrowUpRight,
  ChevronDown,
  Copy,
  HelpCircle,
  Keyboard,
  Loader2,
  MapPin,
  Plus,
  Save,
  Trash2,
} from "lucide-react"

const GREETINGS = [
  { value: "Bp.", key: "1", letter: "b" },
  { value: "Ibu", key: "2", letter: "i" },
  { value: "Sdr.", key: "3", letter: "s" },
  { value: "Adik", key: "4", letter: "a" },
] as const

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
}

function GreetingControl({
  value,
  onChange,
  keyboardMode,
  onEnterNext,
  hasError,
  buttonRef,
  ariaLabel = "Pilih sapaan",
}: {
  value: string
  onChange: (val: string) => void
  keyboardMode: boolean
  onEnterNext?: () => void
  hasError?: boolean
  buttonRef?: React.Ref<HTMLButtonElement>
  ariaLabel?: string
}) {
  const currentIdx = Math.max(
    0,
    GREETINGS.findIndex((g) => g.value === value)
  )

  if (!keyboardMode) {
    return (
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger
          aria-label={ariaLabel}
          className={cn("h-9 w-full bg-background", hasError && "border-destructive")}
        >
          <SelectValue placeholder="Sapaan" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Sapaan</SelectLabel>
            {GREETINGS.map((g) => (
              <SelectItem key={g.value} value={g.value}>
                {g.value}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key.toLowerCase()
    const byKey = GREETINGS.find((g) => g.key === k || g.letter === k)
    if (byKey) {
      e.preventDefault()
      onChange(byKey.value)
      return
    }
    if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") {
      e.preventDefault()
      onChange(GREETINGS[(currentIdx + 1) % GREETINGS.length].value)
      return
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault()
      onChange(GREETINGS[(currentIdx - 1 + GREETINGS.length) % GREETINGS.length].value)
      return
    }
    if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      onEnterNext?.()
    }
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      onClick={() => onChange(GREETINGS[(currentIdx + 1) % GREETINGS.length].value)}
      className={cn(
        "inline-flex h-9 w-full items-center justify-between rounded-md border bg-background px-3 text-sm font-medium text-foreground transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20",
        hasError ? "border-destructive" : "border-input hover:border-foreground/25"
      )}
    >
      <span>{value || "Bp."}</span>
      <ChevronDown className="size-3.5 text-muted-foreground" />
    </button>
  )
}

export default function InputArwah() {
  const nextIdRef = useRef(2)

  const senderGreetingRef = useRef<HTMLButtonElement>(null)
  const senderNameRef = useRef<HTMLInputElement>(null)
  const senderAddressRef = useRef<HTMLInputElement>(null)
  const arwahGreetingRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map())
  const arwahNameRefs = useRef<Map<number, HTMLInputElement | null>>(new Map())
  const arwahAddressRefs = useRef<Map<number, HTMLInputElement | null>>(new Map())
  const pendingFocusRowIdRef = useRef<number | null>(null)

  const [sendersName, setSendersName] = useState<string[]>([])
  const [arwahsName, setArwahsName] = useState<string[]>([])
  const [addresses, setAddresses] = useState<string[]>([])

  // Keyboard shortcut mode — default NONAKTIF
  const [keyboardMode, setKeyboardMode] = useState(false)
  const [shortcutModalOpen, setShortcutModalOpen] = useState(false)

  const [sender, setSender] = useState({ greeting: "Bp.", name: "", address: "" })
  const [senderErrors, setSenderErrors] = useState<FieldErrors>({})

  const [arwahList, setArwahList] = useState<ArwahRow[]>([
    { id: 1, greeting: "Bp.", name: "", address: "" },
  ])
  const [arwahErrors, setArwahErrors] = useState<Record<number, FieldErrors>>({})
  const [autoCopyMakam, setAutoCopyMakam] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      getSendersNameDistinct(),
      getArwahsNameDistinct(),
      getAddressDistinct(),
    ]).then(([sNames, aNames, addrList]) => {
      if (!active) return
      setSendersName(stripGreetingFromList(sNames))
      setArwahsName(stripGreetingFromList(aNames))
      setAddresses(addrList)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const targetId = pendingFocusRowIdRef.current
    if (targetId === null) return
    pendingFocusRowIdRef.current = null
    if (!keyboardMode) return
    requestAnimationFrame(() => {
      arwahGreetingRefs.current.get(targetId)?.focus()
    })
  }, [arwahList, keyboardMode])

  const updateSender = (field: keyof typeof sender, value: string) => {
    setSender((prev) => ({ ...prev, [field]: value }))
    if (field === "name") {
      setSenderErrors((prev) => {
        const next = { ...prev }
        if (hasForbiddenGreeting(value)) {
          next.name = FORBIDDEN_GREETING_MESSAGE
        } else {
          delete next.name
        }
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

  const updateArwah = (id: number, field: keyof Omit<ArwahRow, "id">, value: string) => {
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
    (count: number, focusNew = false) => {
      setArwahList((prev) => {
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

        if (focusNew && created[0]) {
          pendingFocusRowIdRef.current = created[0].id
        }
        return [...prev, ...created]
      })
    },
    [autoCopyMakam, sender.address]
  )

  const removeArwah = useCallback((id: number) => {
    setArwahList((prev) => {
      if (prev.length <= 1) return prev
      const idx = prev.findIndex((item) => item.id === id)
      const nextList = prev.filter((item) => item.id !== id)
      const fallbackRow = nextList[Math.max(0, idx - 1)]
      if (fallbackRow) pendingFocusRowIdRef.current = fallbackRow.id
      return nextList
    })
    setArwahErrors((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const copyMakamToAll = useCallback((sourceAddress: string) => {
    const trimmed = sourceAddress.trim()
    if (!trimmed) {
      toast.info("Isi alamat terlebih dahulu")
      return
    }
    setArwahList((prev) => prev.map((item) => ({ ...item, address: trimmed })))
    setArwahErrors((prev) => {
      const next: Record<number, FieldErrors> = {}
      for (const [k, v] of Object.entries(prev)) {
        const copy = { ...v }
        delete copy.address
        if (Object.keys(copy).length > 0) next[Number(k)] = copy
      }
      return next
    })
    toast.success(`Alamat makam "${trimmed}" diterapkan ke semua arwah`)
  }, [])

  const resetAll = useCallback(() => {
    setSender({ greeting: "Bp.", name: "", address: "" })
    setSenderErrors({})
    setArwahList([{ id: nextIdRef.current++, greeting: "Bp.", name: "", address: "" }])
    setArwahErrors({})
    if (keyboardMode) {
      requestAnimationFrame(() => {
        senderGreetingRef.current?.focus()
      })
    }
  }, [keyboardMode])

  const handleSubmit = useCallback(async () => {
    if (saving) return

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

    if (arwahList.length === 0) {
      toast.error("Minimal harus ada 1 data arwah")
      return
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
      toast.error("Lengkapi kolom yang masih kosong")
      return
    }

    const cap = (str: string) => str.trim().replace(/\b(\w)/g, (m) => m.toUpperCase())

    const payload = {
      name: cap(`${sender.greeting} ${sender.name}`),
      address: cap(sender.address),
      arwahs: arwahList.map((row) => ({
        arwah_name: cap(`${row.greeting} ${row.name}`),
        arwah_address: cap(row.address),
      })),
    }

    setSaving(true)
    try {
      await insertDataHaul(payload)
      toast.success(`Data ${payload.name} (${payload.arwahs.length} arwah) tersimpan`)
      resetAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data haul")
    } finally {
      setSaving(false)
    }
  }, [saving, sender, arwahList, resetAll])

  // Global keyboard shortcuts hanya aktif jika keyboardMode === true
  useEffect(() => {
    if (!keyboardMode) return
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        handleSubmit()
        return
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault()
        addArwahRows(1, true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [keyboardMode, handleSubmit, addArwahRows])

  return (
    <DashLayout>
      <div className="space-y-4 pb-10">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Input Haul Massal
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Tambahkan data pengirim dan daftar arwah yang didoakan.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShortcutModalOpen(true)}
              aria-label="Pengaturan & panduan keyboard shortcut"
              title="Keyboard shortcut"
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                keyboardMode
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground"
              )}
            >
              <HelpCircle className="size-3.5" />
              <span className="hidden sm:inline">
                {keyboardMode ? "Shortcut aktif" : "Shortcut"}
              </span>
            </button>

            <Link
              href="/dashboard/haul/data"
              tabIndex={-1}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
            >
              Arsip data
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* 2-Column Grid */}
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {/* Left Column: Separated Pengirim Card + Arwah Card */}
          <div className="space-y-4">
            {/* Card 1: Data Pengirim */}
            <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-foreground">Data pengirim</h2>
                {sender.address.trim() && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => copyMakamToAll(sender.address)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    <Copy className="size-3" />
                    Samakan ke semua makam
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-[96px_1fr] gap-2.5">
                  <GreetingControl
                    buttonRef={senderGreetingRef}
                    ariaLabel="Sapaan pengirim"
                    keyboardMode={keyboardMode}
                    value={sender.greeting}
                    onChange={(v) => updateSender("greeting", v)}
                    onEnterNext={() => senderNameRef.current?.focus()}
                    hasError={Boolean(senderErrors.greeting)}
                  />

                  <div>
                    <AutoComplete
                      id="sender-name"
                      inputRef={senderNameRef}
                      data={sendersName}
                      value={sender.name}
                      placeholder="Nama Pengirim"
                      onValueChange={(v) => updateSender("name", v)}
                      onEnterNext={
                        keyboardMode ? () => senderAddressRef.current?.focus() : undefined
                      }
                      className={cn("bg-background", senderErrors.name && "border-destructive")}
                    />
                    {senderErrors.name && (
                      <p className="mt-1 text-[11px] text-destructive">{senderErrors.name}</p>
                    )}
                  </div>
                </div>

                <div>
                  <AutoComplete
                    id="sender-address"
                    inputRef={senderAddressRef}
                    data={addresses}
                    value={sender.address}
                    placeholder="Alamat Pengirim"
                    onValueChange={(v) => updateSender("address", v)}
                    onEnterNext={
                      keyboardMode
                        ? () => {
                            const first = arwahList[0]
                            if (first) arwahGreetingRefs.current.get(first.id)?.focus()
                          }
                        : undefined
                    }
                    className={cn("bg-background", senderErrors.address && "border-destructive")}
                  />
                  {senderErrors.address && (
                    <p className="mt-1 text-[11px] text-destructive">{senderErrors.address}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Card 2: Daftar Arwah */}
            <section className="rounded-xl border border-border bg-card p-5 shadow-2xs">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-xs font-semibold text-foreground">Daftar arwah</h2>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {arwahList.length}
                  </span>
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground select-none">
                  <input
                    type="checkbox"
                    tabIndex={-1}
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
                    const isLast = index === arwahList.length - 1

                    const handleRowShortcut = keyboardMode
                      ? (e: React.KeyboardEvent<HTMLInputElement>) => {
                          if (e.altKey && e.key === "Backspace" && arwahList.length > 1) {
                            e.preventDefault()
                            removeArwah(arwah.id)
                            return
                          }
                          if (e.altKey && e.key.toLowerCase() === "m") {
                            e.preventDefault()
                            copyMakamToAll(arwah.address.trim() || sender.address.trim())
                          }
                        }
                      : undefined

                    return (
                      <motion.div
                        key={arwah.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4, transition: { duration: 0.14 } }}
                        transition={{ duration: 0.18 }}
                        className={cn(
                          "space-y-2.5 rounded-lg border p-3.5",
                          rowErr
                            ? "border-destructive/50 bg-destructive/[0.02]"
                            : "border-border/80 bg-secondary/25"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                            Arwah #{index + 1}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {!arwah.address.trim() && sender.address.trim() && (
                              <button
                                type="button"
                                tabIndex={-1}
                                onClick={() => updateArwah(arwah.id, "address", sender.address)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                              >
                                <MapPin className="size-3" />
                                Sama dgn pengirim
                              </button>
                            )}
                            {arwahList.length > 1 && arwah.address.trim() && (
                              <button
                                type="button"
                                tabIndex={-1}
                                onClick={() => copyMakamToAll(arwah.address)}
                                title="Terapkan alamat makam ini ke semua arwah"
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-card hover:text-primary"
                              >
                                <Copy className="size-3" />
                                Samakan semua
                              </button>
                            )}
                            {arwahList.length > 1 && (
                              <button
                                type="button"
                                tabIndex={-1}
                                onClick={() => removeArwah(arwah.id)}
                                aria-label={`Hapus arwah ${index + 1}`}
                                className="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-[96px_1fr] gap-2.5">
                          <GreetingControl
                            buttonRef={(el) => {
                              arwahGreetingRefs.current.set(arwah.id, el)
                            }}
                            ariaLabel={`Sapaan arwah ${index + 1}`}
                            keyboardMode={keyboardMode}
                            value={arwah.greeting}
                            onChange={(v) => updateArwah(arwah.id, "greeting", v)}
                            onEnterNext={() => arwahNameRefs.current.get(arwah.id)?.focus()}
                            hasError={Boolean(rowErr?.greeting)}
                          />

                          <div>
                            <AutoComplete
                              inputRef={(el) => {
                                arwahNameRefs.current.set(arwah.id, el)
                              }}
                              data={arwahsName}
                              value={arwah.name}
                              placeholder="Nama Arwah"
                              onValueChange={(v) => updateArwah(arwah.id, "name", v)}
                              onEnterNext={
                                keyboardMode
                                  ? () => arwahAddressRefs.current.get(arwah.id)?.focus()
                                  : undefined
                              }
                              onKeyDownExtra={handleRowShortcut}
                              className={cn("bg-background", rowErr?.name && "border-destructive")}
                            />
                            {rowErr?.name && (
                              <p className="mt-1 text-[11px] text-destructive">{rowErr.name}</p>
                            )}
                          </div>
                        </div>

                        <div>
                          <AutoComplete
                            inputRef={(el) => {
                              arwahAddressRefs.current.set(arwah.id, el)
                            }}
                            data={addresses}
                            value={arwah.address}
                            placeholder="Alamat Makam"
                            onValueChange={(v) => updateArwah(arwah.id, "address", v)}
                            onEnterNext={
                              keyboardMode
                                ? () => {
                                    if (isLast) {
                                      addArwahRows(1, true)
                                    } else {
                                      const nextRow = arwahList[index + 1]
                                      if (nextRow)
                                        arwahGreetingRefs.current.get(nextRow.id)?.focus()
                                    }
                                  }
                                : undefined
                            }
                            onKeyDownExtra={handleRowShortcut}
                            className={cn(
                              "bg-background",
                              rowErr?.address && "border-destructive"
                            )}
                          />
                          {rowErr?.address && (
                            <p className="mt-1 text-[11px] text-destructive">{rowErr.address}</p>
                          )}
                        </div>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>

              {/* Add Arwah Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    tabIndex={-1}
                    variant="outline"
                    size="sm"
                    onClick={() => addArwahRows(1, keyboardMode)}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Plus className="size-3.5" />
                    Tambah arwah
                  </Button>
                  <Button
                    type="button"
                    tabIndex={-1}
                    variant="ghost"
                    size="sm"
                    onClick={() => addArwahRows(3, keyboardMode)}
                    className="h-8 px-2 font-mono text-xs text-muted-foreground hover:text-foreground"
                  >
                    +3
                  </Button>
                  <Button
                    type="button"
                    tabIndex={-1}
                    variant="ghost"
                    size="sm"
                    onClick={() => addArwahRows(5, keyboardMode)}
                    className="h-8 px-2 font-mono text-xs text-muted-foreground hover:text-foreground"
                  >
                    +5
                  </Button>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Clean Sticky Preview Card */}
          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs lg:sticky lg:top-16">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
              <div className="flex items-baseline gap-2">
                <h2 className="text-xs font-semibold text-foreground">Preview</h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {arwahList.length} arwah
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  tabIndex={-1}
                  variant="ghost"
                  size="sm"
                  onClick={resetAll}
                  disabled={saving}
                  className="h-8 text-xs text-muted-foreground hover:text-destructive"
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSubmit}
                  disabled={saving}
                  className="h-8 gap-1.5 px-4"
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Save className="size-3.5" />
                  )}
                  <span>{saving ? "Menyimpan..." : "Simpan"}</span>
                </Button>
              </div>
            </div>

            <div className="max-h-[540px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="h-9 w-10 px-4 text-xs font-medium text-muted-foreground">
                      No
                    </TableHead>
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Pengirim
                    </TableHead>
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Alamat
                    </TableHead>
                    <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                      Nama Arwah
                    </TableHead>
                    <TableHead className="h-9 px-4 text-xs font-medium text-muted-foreground">
                      Makam
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {arwahList.map((arwah, index) => (
                    <TableRow key={arwah.id} className="hover:bg-secondary/30">
                      <TableCell className="px-4 py-2.5 text-sm text-muted-foreground tabular-nums">
                        {index === 0 ? "1." : ""}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-sm font-medium capitalize text-foreground">
                        {index === 0
                          ? sender.name.trim()
                            ? `${sender.greeting} ${sender.name}`
                            : "—"
                          : ""}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-sm capitalize text-muted-foreground">
                        {index === 0 ? sender.address.trim() || "—" : ""}
                      </TableCell>
                      <TableCell className="px-3 py-2.5 text-sm capitalize text-foreground">
                        <span className="mr-1.5 text-xs text-muted-foreground tabular-nums">
                          {index + 1}.
                        </span>
                        {arwah.name.trim() ? `${arwah.greeting} ${arwah.name}` : "—"}
                      </TableCell>
                      <TableCell className="px-4 py-2.5 text-sm capitalize text-muted-foreground">
                        {arwah.address.trim() || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        </div>

        {/* Modal Pengaturan & Panduan Keyboard Shortcut */}
        <Dialog open={shortcutModalOpen} onOpenChange={setShortcutModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <Keyboard className="size-4 text-primary" />
                Keyboard Shortcut
              </DialogTitle>
              <DialogDescription className="text-xs">
                Aktifkan mode keyboard untuk input data cepat tanpa mouse.
              </DialogDescription>
            </DialogHeader>

            {/* Switch Aktif/Nonaktif */}
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3.5 py-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Aktifkan keyboard shortcut
                </p>
                <p className="text-xs text-muted-foreground">
                  {keyboardMode ? "Aktif — navigasi penuh dengan keyboard" : "Nonaktif (default)"}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={keyboardMode}
                aria-label="Aktifkan keyboard shortcut"
                onClick={() => setKeyboardMode((prev) => !prev)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  keyboardMode ? "bg-primary" : "bg-muted-foreground/30"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none block size-4 rounded-full bg-white shadow-xs transition-transform",
                    keyboardMode ? "translate-x-6" : "translate-x-1"
                  )}
                />
              </button>
            </div>

            {/* Daftar Shortcut */}
            <div className={cn("space-y-2 text-xs transition-opacity", !keyboardMode && "opacity-55")}>
              {[
                { keys: "1 / 2 / 3 / 4", desc: "Pilih sapaan (Bp. / Ibu / Sdr. / Adik) atau huruf B/I/S/A" },
                { keys: "Enter", desc: "Pindah kolom otomatis; di makam terakhir langsung tambah arwah" },
                { keys: "Alt + N", desc: "Tambah baris arwah baru" },
                { keys: "Alt + M", desc: "Samakan alamat makam baris aktif ke semua arwah" },
                { keys: "Alt + Backspace", desc: "Hapus baris arwah yang sedang aktif" },
                { keys: "Ctrl / Cmd + Enter", desc: "Simpan data haul & reset form" },
              ].map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-4 border-b border-border/60 py-2 last:border-0"
                >
                  <span className="text-muted-foreground">{item.desc}</span>
                  <kbd className="shrink-0 rounded border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashLayout>
  )
}
