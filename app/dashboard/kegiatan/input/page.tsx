"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Save,
  ArrowLeft,
  Loader2,
  Check,
  Plus,
  Search,
  Tag,
  Trash2,
} from "lucide-react"
import {
  deleteKategori,
  findOrCreateKategoriByName,
  getKategoriAllClient,
  insertKegiatan,
  updateKegiatan,
} from "@/lib/supabase/queries-client"
import type { KegiatanKategori } from "@/types/kegiatan"
import { toast } from "sonner"
import Link from "next/link"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { createClient } from "@/lib/supabase/client"
import { DatePickerField } from "@/components/date-picker-field"
import { cn } from "@/lib/utils"

const isDedicatedProgramKategori = (name: string) =>
  /kemerdekaan|agustus|hut\s*ri|ramadhan|ramadan/i.test(name)

export default function InputKegiatan() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get("id")

  const [kategoriList, setKategoriList] = useState<KegiatanKategori[]>([])
  const [kategoriInput, setKategoriInput] = useState("")
  const [kategoriOpen, setKategoriOpen] = useState(false)
  const [deletingKatId, setDeletingKatId] = useState<number | null>(null)
  const kategoriBoxRef = useRef<HTMLDivElement | null>(null)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState("")
  const [year, setYear] = useState(new Date().getFullYear().toString())
  const [isPublished, setIsPublished] = useState(true)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(!!editId)

  const refreshKategori = async () => {
    const allKategori = await getKategoriAllClient()
    setKategoriList(
      allKategori.filter((k) => !isDedicatedProgramKategori(k.name))
    )
    return allKategori
  }

  useEffect(() => {
    let active = true
    ;(async () => {
      const allKategori = await getKategoriAllClient()
      if (!active) return
      const generalKategori = allKategori.filter(
        (k) => !isDedicatedProgramKategori(k.name)
      )
      setKategoriList(generalKategori)

      if (editId) {
        const supabase = createClient()
        const { data, error } = await supabase
          .schema("db_kanggotan2")
          .from("kegiatan")
          .select("*")
          .eq("id", Number(editId))
          .single()

        if (!active) return
        if (error || !data) {
          toast.error("Kegiatan tidak ditemukan")
          setFetching(false)
          return
        }
        const matched = allKategori.find((k) => k.id === data.kategori_id)
        setKategoriInput(matched?.name || "")
        setTitle(data.title)
        setDescription(data.description || "")
        setDate(data.date)
        setYear(String(data.year))
        setIsPublished(data.is_published)
        setFetching(false)
      }
    })()

    return () => {
      active = false
    }
  }, [editId])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        kategoriBoxRef.current &&
        !kategoriBoxRef.current.contains(e.target as Node)
      ) {
        setKategoriOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const trimmedKategori = kategoriInput.trim()

  const filteredKategori = useMemo(() => {
    if (!trimmedKategori) return kategoriList
    const q = trimmedKategori.toLowerCase()
    return kategoriList.filter((k) => k.name.toLowerCase().includes(q))
  }, [kategoriList, trimmedKategori])

  const exactMatch = useMemo(() => {
    if (!trimmedKategori) return undefined
    const q = trimmedKategori.toLowerCase()
    return kategoriList.find((k) => k.name.toLowerCase() === q)
  }, [kategoriList, trimmedKategori])

  const handleDeleteKategori = async (kat: KegiatanKategori) => {
    if (
      !confirm(
        `Hapus kategori "${kat.name}"? Kegiatan yang memakai kategori ini bisa ikut terhapus.`
      )
    ) {
      return
    }
    setDeletingKatId(kat.id)
    try {
      await deleteKategori(kat.id)
      if (kategoriInput.trim().toLowerCase() === kat.name.toLowerCase()) {
        setKategoriInput("")
      }
      toast.success(`Kategori "${kat.name}" dihapus`)
      await refreshKategori()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus kategori")
    } finally {
      setDeletingKatId(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !date || !trimmedKategori) {
      toast.error("Judul, tanggal, dan kategori wajib diisi")
      return
    }
    setLoading(true)
    try {
      const kategori = await findOrCreateKategoriByName(trimmedKategori)
      const payload = {
        kategori_id: kategori.id,
        title: title.trim(),
        description: description.trim() || undefined,
        date,
        year: Number(year),
        is_published: isPublished,
      }
      if (editId) {
        await updateKegiatan(Number(editId), payload)
        toast.success("Kegiatan berhasil diupdate")
      } else {
        await insertKegiatan(payload)
        toast.success("Kegiatan berhasil ditambahkan")
      }
      router.push("/dashboard/kegiatan")
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan kegiatan")
    } finally {
      setLoading(false)
    }
  }

  if (fetching) {
    return (
      <DashLayout>
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="size-5 animate-spin mr-2" /> Memuat data kegiatan...
        </div>
      </DashLayout>
    )
  }

  return (
    <DashLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <Button variant="ghost" size="icon" asChild className="size-8 shrink-0">
            <Link href="/dashboard/kegiatan">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {editId ? "Edit Agenda Kegiatan" : "Tambah Agenda Kegiatan"}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {editId
                ? "Perbarui jadwal agenda umum RISMA"
                : "Catat agenda umum seperti pengajian, kerja bakti, maulid, atau kegiatan sosial"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          {/* Card Form Input */}
          <div className="w-full rounded-xl border border-border bg-card p-5 sm:p-6">
              <form onSubmit={handleSubmit}>
                <FieldGroup className="gap-5">
                  {/* Kategori Free-Input + Search Recommendations */}
                  <Field>
                    <FieldLabel htmlFor="kategori" className="text-sm">
                      Kategori
                    </FieldLabel>
                    <div ref={kategoriBoxRef} className="relative">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="kategori"
                          value={kategoriInput}
                          onFocus={() => setKategoriOpen(true)}
                          onChange={(e) => {
                            setKategoriInput(e.target.value)
                            setKategoriOpen(true)
                          }}
                          placeholder="Ketik atau pilih kategori (mis. Pengajian, Kerja Bakti)"
                          autoComplete="off"
                          className="pl-8"
                        />
                      </div>

                      {kategoriOpen && (
                        <div className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-md">
                          <div className="max-h-52 overflow-y-auto p-1">
                            {filteredKategori.map((k) => {
                              const selected =
                                k.name.toLowerCase() ===
                                trimmedKategori.toLowerCase()
                              return (
                                <button
                                  key={k.id}
                                  type="button"
                                  onClick={() => {
                                    setKategoriInput(k.name)
                                    setKategoriOpen(false)
                                  }}
                                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm text-popover-foreground transition-colors hover:bg-accent"
                                >
                                  <span>{k.name}</span>
                                  {selected && (
                                    <Check className="size-3.5 text-primary" />
                                  )}
                                </button>
                              )
                            })}

                            {trimmedKategori && !exactMatch && (
                              <button
                                type="button"
                                onClick={() => setKategoriOpen(false)}
                                className="flex w-full items-center gap-2 rounded-md border-t border-border/60 px-2.5 py-2 text-left text-xs font-medium text-primary hover:bg-accent"
                              >
                                <Plus className="size-3.5 shrink-0" />
                                <span>
                                  Gunakan kategori baru:{" "}
                                  <strong>{trimmedKategori}</strong>
                                </span>
                              </button>
                            )}

                            {filteredKategori.length === 0 && !trimmedKategori && (
                              <p className="px-2.5 py-2 text-xs text-muted-foreground">
                                Ketik nama kategori baru (mis. Pengajian).
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="title" className="text-sm">
                      Judul Kegiatan
                    </FieldLabel>
                    <Input
                      id="title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Pengajian Rutin Malam Jumat"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="desc" className="text-sm">
                      Deskripsi
                    </FieldLabel>
                    <Textarea
                      id="desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Deskripsi kegiatan (opsional)"
                      rows={4}
                    />
                  </Field>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="date" className="text-sm">
                        Tanggal
                      </FieldLabel>
                      <DatePickerField value={date} onChange={setDate} year={year} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="year" className="text-sm">
                        Tahun
                      </FieldLabel>
                      <Input
                        id="year"
                        type="number"
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        min={2020}
                        max={2099}
                      />
                    </Field>
                  </div>

                  <Field>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={isPublished}
                          onChange={(e) => setIsPublished(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 rounded-full bg-muted peer-checked:bg-primary transition-colors" />
                        <div className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4" />
                      </div>
                      <div>
                        <span className="text-sm font-medium">Published</span>
                        <p className="text-xs text-muted-foreground">
                          Tampilkan di halaman publik
                        </p>
                      </div>
                    </label>
                  </Field>

                  <div className="flex justify-end border-t border-border/60 pt-4">
                    <Button type="submit" disabled={loading}>
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          Menyimpan...
                        </>
                      ) : (
                        <>
                          <Save className="mr-2 size-4" />
                          Simpan
                        </>
                      )}
                    </Button>
                  </div>
                </FieldGroup>
              </form>
          </div>

          {/* Card Daftar Kategori */}
          <div className="w-full rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Tag className="size-4 text-primary" />
                  <h2 className="text-sm font-semibold text-foreground">
                    Daftar Kategori
                  </h2>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {kategoriList.length}
                </span>
              </div>

              <p className="mb-3 text-xs text-muted-foreground">
                Klik kategori untuk langsung memilihnya, atau ketik kategori baru di kolom input.
              </p>

              {kategoriList.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Belum ada kategori tersimpan.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {kategoriList.map((kat) => {
                    const isSelected =
                      kat.name.toLowerCase() === trimmedKategori.toLowerCase()
                    return (
                      <div
                        key={kat.id}
                        className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setKategoriInput(kat.name)
                            setKategoriOpen(false)
                          }}
                          className={cn(
                            "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium transition-colors",
                            isSelected
                              ? "bg-primary/10 font-semibold text-primary"
                              : "text-foreground hover:bg-secondary"
                          )}
                        >
                          <span className="truncate">{kat.name}</span>
                          {isSelected && (
                            <Check className="ml-auto size-3.5 shrink-0 text-primary" />
                          )}
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={deletingKatId === kat.id}
                          onClick={() => void handleDeleteKategori(kat)}
                          aria-label={`Hapus kategori ${kat.name}`}
                          className="size-7 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          {deletingKatId === kat.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}
          </div>
        </div>
      </div>
    </DashLayout>
  )
}
