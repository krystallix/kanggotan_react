"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  deleteKemerdekaanLomba,
  deleteKemerdekaanPj,
  getAllDataRismaClient,
  getKemerdekaanEdisiAllClient,
  getKemerdekaanLombaByYearClient,
  getKemerdekaanPjByYearClient,
  insertKemerdekaanLomba,
  insertKemerdekaanPj,
  updateKemerdekaanLomba,
  updateKemerdekaanPj,
  upsertKemerdekaanEdisi,
} from "@/lib/supabase/queries-client"
import type { DataRisma } from "@/types/data-risma"
import RismaMemberCombobox from "@/components/dashboard/risma-member-combobox"
import type {
  KemerdekaanEdisi,
  KemerdekaanLomba,
  KemerdekaanPj,
} from "@/types/kemerdekaan"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  Edit3,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Trophy,
  User,
  Users,
} from "lucide-react"

type TabKey = "pj" | "lomba" | "edisi"

export default function KemerdekaanManager() {
  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState<number>(currentYear)
  const [edisiList, setEdisiList] = useState<KemerdekaanEdisi[]>([])
  const [pjList, setPjList] = useState<KemerdekaanPj[]>([])
  const [lombaList, setLombaList] = useState<KemerdekaanLomba[]>([])
  const [rismaMembers, setRismaMembers] = useState<DataRisma[]>([])
  const [tab, setTab] = useState<TabKey>("pj")
  const [loading, setLoading] = useState(true)

  // Edisi form state
  const [edisiForm, setEdisiForm] = useState({
    tema: `Semarak Kemerdekaan ${currentYear}`,
    deskripsi: "",
    tanggal_mulai: "",
    tanggal_selesai: "",
    lokasi: "Kanggotan Lor",
    is_published: true,
  })
  const [savingEdisi, setSavingEdisi] = useState(false)

  // New Year Edition dialog
  const [newYearOpen, setNewYearOpen] = useState(false)
  const [newYearInput, setNewYearInput] = useState(String(currentYear + 1))

  // PJ Modal state
  const [pjModalOpen, setPjModalOpen] = useState(false)
  const [editingPj, setEditingPj] = useState<KemerdekaanPj | null>(null)
  const [savingPj, setSavingPj] = useState(false)
  const [pjForm, setPjForm] = useState({
    nama: "",
    jabatan: "",
    seksi: "",
    kontak: "",
    catatan: "",
    sort_order: 0,
  })

  // Lomba Modal state
  const [lombaModalOpen, setLombaModalOpen] = useState(false)
  const [editingLomba, setEditingLomba] = useState<KemerdekaanLomba | null>(null)
  const [savingLomba, setSavingLomba] = useState(false)
  const [lombaForm, setLombaForm] = useState({
    nama: "",
    kategori_peserta: "",
    deskripsi: "",
    tanggal: "",
    jam: "",
    lokasi: "",
    pic_nama: "",
    pic_kontak: "",
    sort_order: 0,
    has_pertandingan: false,
  })

  const loadData = useCallback(async (yearToLoad: number) => {
    setLoading(true)
    try {
      const [allEdisi, pjs, lombas] = await Promise.all([
        getKemerdekaanEdisiAllClient(),
        getKemerdekaanPjByYearClient(yearToLoad),
        getKemerdekaanLombaByYearClient(yearToLoad),
      ])
      setEdisiList(allEdisi)
      setPjList(pjs)
      setLombaList(lombas)

      const activeEdisi = allEdisi.find((e) => e.year === yearToLoad)
      setEdisiForm({
        tema: activeEdisi?.tema || `Semarak Kemerdekaan ${yearToLoad}`,
        deskripsi: activeEdisi?.deskripsi || "",
        tanggal_mulai: activeEdisi?.tanggal_mulai || "",
        tanggal_selesai: activeEdisi?.tanggal_selesai || "",
        lokasi: activeEdisi?.lokasi || "Kanggotan Lor",
        is_published: activeEdisi?.is_published ?? true,
      })
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal memuat data Semarak Kemerdekaan"
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData(selectedYear)
    }, 0)
    return () => clearTimeout(timer)
  }, [loadData, selectedYear])

  useEffect(() => {
    let active = true
    getAllDataRismaClient()
      .then((list) => {
        if (active) setRismaMembers(list)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const yearOptions = Array.from(
    new Set([currentYear, selectedYear, ...edisiList.map((e) => e.year)])
  ).sort((a, b) => b - a)

  const handleSaveEdisi = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!edisiForm.tema.trim()) {
      toast.error("Tema Semarak Kemerdekaan wajib diisi")
      return
    }
    setSavingEdisi(true)
    try {
      await upsertKemerdekaanEdisi({
        year: selectedYear,
        tema: edisiForm.tema,
        deskripsi: edisiForm.deskripsi || null,
        tanggal_mulai: edisiForm.tanggal_mulai || null,
        tanggal_selesai: edisiForm.tanggal_selesai || null,
        lokasi: edisiForm.lokasi || "Kanggotan Lor",
        is_published: edisiForm.is_published,
      })
      toast.success(`Info Semarak Kemerdekaan ${selectedYear} tersimpan`)
      await loadData(selectedYear)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan edisi")
    } finally {
      setSavingEdisi(false)
    }
  }

  const handleCreateNewYear = async () => {
    const parsed = Number(newYearInput)
    if (!Number.isInteger(parsed) || parsed < 2018 || parsed > 2100) {
      toast.error("Masukkan tahun yang valid (2018–2100)")
      return
    }
    try {
      await upsertKemerdekaanEdisi({
        year: parsed,
        tema: `Semarak Kemerdekaan ${parsed}`,
        lokasi: "Kanggotan Lor",
        is_published: true,
      })
      setNewYearOpen(false)
      setSelectedYear(parsed)
      toast.success(`Edisi Semarak Kemerdekaan ${parsed} siap dikelola`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat edisi baru")
    }
  }

  const openAddPj = () => {
    setEditingPj(null)
    setPjForm({
      nama: "",
      jabatan: "",
      seksi: "",
      kontak: "",
      catatan: "",
      sort_order: pjList.length + 1,
    })
    setPjModalOpen(true)
  }

  const openEditPj = (pj: KemerdekaanPj) => {
    setEditingPj(pj)
    setPjForm({
      nama: pj.nama,
      jabatan: pj.jabatan,
      seksi: pj.seksi || "",
      kontak: pj.kontak || "",
      catatan: pj.catatan || "",
      sort_order: pj.sort_order,
    })
    setPjModalOpen(true)
  }

  const handleSavePj = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pjForm.nama.trim() || !pjForm.jabatan.trim()) {
      toast.error("Nama dan jabatan PJ wajib diisi")
      return
    }
    setSavingPj(true)
    try {
      // Pastikan edisi tahun ini ada sebelum insert FK
      await upsertKemerdekaanEdisi({
        year: selectedYear,
        tema: edisiForm.tema || `Semarak Kemerdekaan ${selectedYear}`,
        deskripsi: edisiForm.deskripsi || null,
        tanggal_mulai: edisiForm.tanggal_mulai || null,
        tanggal_selesai: edisiForm.tanggal_selesai || null,
        lokasi: edisiForm.lokasi || "Kanggotan Lor",
        is_published: edisiForm.is_published,
      })

      if (editingPj) {
        await updateKemerdekaanPj(editingPj.id, {
          nama: pjForm.nama,
          jabatan: pjForm.jabatan,
          seksi: pjForm.seksi,
          kontak: pjForm.kontak || null,
          catatan: pjForm.catatan || null,
          sort_order: Number(pjForm.sort_order) || 0,
        })
        toast.success("Data PJ diperbarui")
      } else {
        await insertKemerdekaanPj({
          year: selectedYear,
          nama: pjForm.nama,
          jabatan: pjForm.jabatan,
          seksi: pjForm.seksi,
          kontak: pjForm.kontak || null,
          catatan: pjForm.catatan || null,
          sort_order: Number(pjForm.sort_order) || 0,
        })
        toast.success("PJ baru ditambahkan")
      }
      setPjModalOpen(false)
      await loadData(selectedYear)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan PJ")
    } finally {
      setSavingPj(false)
    }
  }

  const handleDeletePj = async (pj: KemerdekaanPj) => {
    if (!confirm(`Hapus PJ "${pj.nama} (${pj.jabatan})"?`)) return
    try {
      await deleteKemerdekaanPj(pj.id)
      toast.success("PJ dihapus")
      await loadData(selectedYear)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus PJ")
    }
  }

  const openAddLomba = () => {
    setEditingLomba(null)
    setLombaForm({
      nama: "",
      kategori_peserta: "",
      deskripsi: "",
      tanggal: "",
      jam: "",
      lokasi: "",
      pic_nama: "",
      pic_kontak: "",
      sort_order: lombaList.length + 1,
      has_pertandingan: false,
    })
    setLombaModalOpen(true)
  }

  const openEditLomba = (lomba: KemerdekaanLomba) => {
    setEditingLomba(lomba)
    setLombaForm({
      nama: lomba.nama,
      kategori_peserta: lomba.kategori_peserta || "",
      deskripsi: lomba.deskripsi || "",
      tanggal: lomba.tanggal || "",
      jam: lomba.jam ? lomba.jam.slice(0, 5) : "",
      lokasi: lomba.lokasi || "",
      pic_nama: lomba.pic_nama || "",
      pic_kontak: lomba.pic_kontak || "",
      sort_order: lomba.sort_order,
      has_pertandingan: lomba.has_pertandingan,
    })
    setLombaModalOpen(true)
  }

  const handleSaveLomba = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!lombaForm.nama.trim() || !lombaForm.pic_nama.trim()) {
      toast.error("Nama lomba dan PJ lomba wajib diisi")
      return
    }
    setSavingLomba(true)
    try {
      await upsertKemerdekaanEdisi({
        year: selectedYear,
        tema: edisiForm.tema || `Semarak Kemerdekaan ${selectedYear}`,
        deskripsi: edisiForm.deskripsi || null,
        tanggal_mulai: edisiForm.tanggal_mulai || null,
        tanggal_selesai: edisiForm.tanggal_selesai || null,
        lokasi: edisiForm.lokasi || "Kanggotan Lor",
        is_published: edisiForm.is_published,
      })

      if (editingLomba) {
        await updateKemerdekaanLomba(editingLomba.id, {
          nama: lombaForm.nama,
          kategori_peserta: lombaForm.kategori_peserta,
          deskripsi: lombaForm.deskripsi || null,
          tanggal: lombaForm.tanggal || null,
          jam: lombaForm.jam || null,
          lokasi: lombaForm.lokasi || null,
          pic_nama: lombaForm.pic_nama,
          pic_kontak: lombaForm.pic_kontak || null,
          sort_order: Number(lombaForm.sort_order) || 0,
          has_pertandingan: lombaForm.has_pertandingan,
        })
        toast.success("Data lomba diperbarui")
      } else {
        await insertKemerdekaanLomba({
          year: selectedYear,
          nama: lombaForm.nama,
          kategori_peserta: lombaForm.kategori_peserta,
          deskripsi: lombaForm.deskripsi || null,
          tanggal: lombaForm.tanggal || null,
          jam: lombaForm.jam || null,
          lokasi: lombaForm.lokasi || null,
          pic_nama: lombaForm.pic_nama,
          pic_kontak: lombaForm.pic_kontak || null,
          sort_order: Number(lombaForm.sort_order) || 0,
          has_pertandingan: lombaForm.has_pertandingan,
        })
        toast.success("Lomba baru ditambahkan")
      }
      setLombaModalOpen(false)
      await loadData(selectedYear)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan lomba")
    } finally {
      setSavingLomba(false)
    }
  }

  const handleDeleteLomba = async (lomba: KemerdekaanLomba) => {
    if (!confirm(`Hapus lomba "${lomba.nama}"? Semua data pertandingan di dalamnya juga akan terhapus.`)) {
      return
    }
    try {
      await deleteKemerdekaanLomba(lomba.id)
      toast.success("Lomba dihapus")
      await loadData(selectedYear)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus lomba")
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Semarak Kemerdekaan {selectedYear}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Kelola penanggung jawab (PJ), daftar lomba, turnamen, dan info edisi HUT RI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={String(selectedYear)}
            onValueChange={(v) => setSelectedYear(Number(v))}
          >
            <SelectTrigger className="h-8 w-[104px] bg-card text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNewYearOpen(true)}
            className="h-8 gap-1 text-xs"
          >
            <Plus className="size-3.5" />
            Tahun Baru
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData(selectedYear)}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Muat Ulang
          </Button>

          <Link
            href={`/kemerdekaan?year=${selectedYear}`}
            target="_blank"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Halaman Publik
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-secondary/40 p-1">
          {[
            { key: "pj" as const, label: `Penanggung Jawab (${pjList.length})`, icon: Users },
            { key: "lomba" as const, label: `Daftar Lomba (${lombaList.length})`, icon: Trophy },
            { key: "edisi" as const, label: "Info Edisi", icon: CalendarDays },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                tab === key
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {tab === "pj" && (
            <Button size="sm" onClick={openAddPj} className="h-8 gap-1.5 text-xs">
              <Plus className="size-3.5" />
              Tambah PJ
            </Button>
          )}
          {tab === "lomba" && (
            <Button size="sm" onClick={openAddLomba} className="h-8 gap-1.5 text-xs">
              <Plus className="size-3.5" />
              Tambah Lomba
            </Button>
          )}
        </div>
      </div>

      {/* TAB 1: PENANGGUNG JAWAB (PJ) */}
      {tab === "pj" && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat daftar PJ...
            </div>
          ) : pjList.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Users className="mx-auto mb-2 size-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">
                Belum ada PJ untuk Semarak Kemerdekaan {selectedYear}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tambahkan Ketua Panitia, Koordinator Lomba, Humas, atau PJ lainnya.
              </p>
              <Button size="sm" onClick={openAddPj} className="mt-4 gap-1.5 text-xs">
                <Plus className="size-3.5" />
                Tambah PJ Pertama
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {pjList.map((pj) => (
                <div
                  key={pj.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {pj.nama}
                      </span>
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {pj.jabatan}
                      </span>
                      {pj.seksi && (
                        <span className="text-xs text-muted-foreground">
                          · {pj.seksi}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {pj.kontak && <span className="font-mono">WA: {pj.kontak}</span>}
                      {pj.catatan && <span>{pj.catatan}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditPj(pj)}
                      className="size-8"
                      aria-label={`Edit ${pj.nama}`}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleDeletePj(pj)}
                      className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus ${pj.nama}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: DAFTAR LOMBA */}
      {tab === "lomba" && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat daftar lomba...
            </div>
          ) : lombaList.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Trophy className="mx-auto mb-2 size-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">
                Belum ada lomba untuk tahun {selectedYear}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tambahkan lomba anak-anak, remaja, bapak-bapak, atau turnamen voli.
              </p>
              <Button size="sm" onClick={openAddLomba} className="mt-4 gap-1.5 text-xs">
                <Plus className="size-3.5" />
                Tambah Lomba Pertama
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {lombaList.map((lomba) => (
                <div
                  key={lomba.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {lomba.nama}
                      </span>
                      {lomba.kategori_peserta && (
                        <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {lomba.kategori_peserta}
                        </span>
                      )}
                      {lomba.has_pertandingan && (
                        <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Turnamen / Klasemen
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {lomba.tanggal && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3" />
                          {lomba.tanggal}
                        </span>
                      )}
                      {lomba.jam && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {lomba.jam.slice(0, 5)} WIB
                        </span>
                      )}
                      {lomba.lokasi && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {lomba.lokasi}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        PJ: {lomba.pic_nama}
                        {lomba.pic_kontak ? ` (${lomba.pic_kontak})` : ""}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    {lomba.has_pertandingan && (
                      <Button asChild variant="outline" size="sm" className="h-8 text-xs">
                        <Link href={`/dashboard/kegiatan/pertandingan?lomba=${lomba.id}`}>
                          Pertandingan
                          <ArrowUpRight className="ml-1 size-3" />
                        </Link>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditLomba(lomba)}
                      className="size-8"
                      aria-label={`Edit ${lomba.nama}`}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleDeleteLomba(lomba)}
                      className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus ${lomba.nama}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: INFO EDISI */}
      {tab === "edisi" && (
        <form
          onSubmit={handleSaveEdisi}
          className="rounded-xl border border-border bg-card p-5"
        >
          <FieldGroup className="space-y-4">
            <Field>
              <FieldLabel className="text-xs">Tema / Judul Edisi</FieldLabel>
              <Input
                value={edisiForm.tema}
                onChange={(e) =>
                  setEdisiForm((prev) => ({ ...prev, tema: e.target.value }))
                }
                placeholder={`Semarak Kemerdekaan ${selectedYear}`}
              />
            </Field>

            <Field>
              <FieldLabel className="text-xs">Deskripsi Singkat</FieldLabel>
              <Textarea
                rows={3}
                value={edisiForm.deskripsi}
                onChange={(e) =>
                  setEdisiForm((prev) => ({ ...prev, deskripsi: e.target.value }))
                }
                placeholder="Rangkaian lomba dan acara peringatan HUT RI di Kanggotan Lor..."
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel className="text-xs">Tanggal Mulai</FieldLabel>
                <Input
                  type="date"
                  value={edisiForm.tanggal_mulai}
                  onChange={(e) =>
                    setEdisiForm((prev) => ({
                      ...prev,
                      tanggal_mulai: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Tanggal Selesai</FieldLabel>
                <Input
                  type="date"
                  value={edisiForm.tanggal_selesai}
                  onChange={(e) =>
                    setEdisiForm((prev) => ({
                      ...prev,
                      tanggal_selesai: e.target.value,
                    }))
                  }
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Lokasi Utama</FieldLabel>
                <Input
                  value={edisiForm.lokasi}
                  onChange={(e) =>
                    setEdisiForm((prev) => ({ ...prev, lokasi: e.target.value }))
                  }
                  placeholder="Kanggotan Lor"
                />
              </Field>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={edisiForm.is_published}
                onChange={(e) =>
                  setEdisiForm((prev) => ({
                    ...prev,
                    is_published: e.target.checked,
                  }))
                }
                className="size-4 rounded border-border"
              />
              Tampilkan di halaman publik `/kemerdekaan`
            </label>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" disabled={savingEdisi} className="gap-1.5">
                {savingEdisi ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Simpan Info Edisi
              </Button>
            </div>
          </FieldGroup>
        </form>
      )}

      {/* Modal Tambah Tahun Baru */}
      <Dialog open={newYearOpen} onOpenChange={setNewYearOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Tambah Edisi Tahun</DialogTitle>
            <DialogDescription>
              Buat edisi Semarak Kemerdekaan baru berdasarkan tahun Masehi.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            value={newYearInput}
            onChange={(e) => setNewYearInput(e.target.value)}
            min={2018}
            max={2100}
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setNewYearOpen(false)}>
              Batal
            </Button>
            <Button size="sm" onClick={() => void handleCreateNewYear()}>
              Buat Edisi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Edit PJ */}
      <Dialog open={pjModalOpen} onOpenChange={setPjModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPj ? "Edit Penanggung Jawab" : "Tambah Penanggung Jawab"}
            </DialogTitle>
            <DialogDescription>
              Struktur panitia &amp; PJ Semarak Kemerdekaan {selectedYear}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePj} className="space-y-3">
            <Field>
              <FieldLabel className="text-xs">Nama Lengkap *</FieldLabel>
              <RismaMemberCombobox
                value={pjForm.nama}
                onChange={(val) => setPjForm((p) => ({ ...p, nama: val }))}
                members={rismaMembers}
                placeholder="Cari atau ketik nama anggota RISMA..."
                required
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">Jabatan / Peran *</FieldLabel>
                <Input
                  value={pjForm.jabatan}
                  onChange={(e) =>
                    setPjForm((p) => ({ ...p, jabatan: e.target.value }))
                  }
                  placeholder="Contoh: Ketua Panitia"
                  required
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Seksi / Bidang</FieldLabel>
                <Input
                  value={pjForm.seksi}
                  onChange={(e) => setPjForm((p) => ({ ...p, seksi: e.target.value }))}
                  placeholder="Inti / Lomba / Humas"
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">No. WhatsApp</FieldLabel>
                <Input
                  value={pjForm.kontak}
                  onChange={(e) =>
                    setPjForm((p) => ({ ...p, kontak: e.target.value }))
                  }
                  placeholder="081234567890"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Urutan Tampil</FieldLabel>
                <Input
                  type="number"
                  min={0}
                  value={pjForm.sort_order}
                  onChange={(e) =>
                    setPjForm((p) => ({ ...p, sort_order: Number(e.target.value) }))
                  }
                />
              </Field>
            </div>
            <Field>
              <FieldLabel className="text-xs">Catatan (Opsional)</FieldLabel>
              <Input
                value={pjForm.catatan}
                onChange={(e) =>
                  setPjForm((p) => ({ ...p, catatan: e.target.value }))
                }
                placeholder="Koordinator lomba anak-anak & hadiah"
              />
            </Field>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPjModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={savingPj}>
                {savingPj && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tambah / Edit Lomba */}
      <Dialog open={lombaModalOpen} onOpenChange={setLombaModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingLomba ? "Edit Lomba" : "Tambah Lomba Kemerdekaan"}
            </DialogTitle>
            <DialogDescription>
              Lomba untuk Semarak Kemerdekaan {selectedYear}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveLomba} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">Nama Lomba *</FieldLabel>
                <Input
                  value={lombaForm.nama}
                  onChange={(e) =>
                    setLombaForm((p) => ({ ...p, nama: e.target.value }))
                  }
                  placeholder="Contoh: Turnamen Voli Antar RT"
                  required
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Kategori Peserta</FieldLabel>
                <Input
                  value={lombaForm.kategori_peserta}
                  onChange={(e) =>
                    setLombaForm((p) => ({
                      ...p,
                      kategori_peserta: e.target.value,
                    }))
                  }
                  placeholder="Anak-anak / Remaja / Umum"
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field>
                <FieldLabel className="text-xs">Tanggal</FieldLabel>
                <Input
                  type="date"
                  value={lombaForm.tanggal}
                  onChange={(e) =>
                    setLombaForm((p) => ({ ...p, tanggal: e.target.value }))
                  }
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Jam (WIB)</FieldLabel>
                <Input
                  type="time"
                  value={lombaForm.jam}
                  onChange={(e) =>
                    setLombaForm((p) => ({ ...p, jam: e.target.value }))
                  }
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Lokasi</FieldLabel>
                <Input
                  value={lombaForm.lokasi}
                  onChange={(e) =>
                    setLombaForm((p) => ({ ...p, lokasi: e.target.value }))
                  }
                  placeholder="Lapangan Kanggotan"
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">PJ Lomba *</FieldLabel>
                <RismaMemberCombobox
                  value={lombaForm.pic_nama}
                  onChange={(val) =>
                    setLombaForm((p) => ({ ...p, pic_nama: val }))
                  }
                  members={rismaMembers}
                  placeholder="Cari atau ketik nama PJ dari RISMA..."
                  required
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Kontak WA PJ</FieldLabel>
                <Input
                  value={lombaForm.pic_kontak}
                  onChange={(e) =>
                    setLombaForm((p) => ({ ...p, pic_kontak: e.target.value }))
                  }
                  placeholder="081234567890"
                />
              </Field>
            </div>

            <Field>
              <FieldLabel className="text-xs">Deskripsi / Aturan Singkat</FieldLabel>
              <Textarea
                rows={2}
                value={lombaForm.deskripsi}
                onChange={(e) =>
                  setLombaForm((p) => ({ ...p, deskripsi: e.target.value }))
                }
                placeholder="Ketentuan peserta, sistem gugur / poin, dll."
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={lombaForm.has_pertandingan}
                  onChange={(e) =>
                    setLombaForm((p) => ({
                      ...p,
                      has_pertandingan: e.target.checked,
                    }))
                  }
                  className="size-4 rounded border-border"
                />
                Ada jadwal pertandingan &amp; klasemen (seperti Voli)
              </label>

              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Urutan:</span>
                <Input
                  type="number"
                  min={0}
                  value={lombaForm.sort_order}
                  onChange={(e) =>
                    setLombaForm((p) => ({
                      ...p,
                      sort_order: Number(e.target.value),
                    }))
                  }
                  className="h-8 w-16 text-xs"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLombaModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={savingLomba}>
                {savingLomba && (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                )}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
