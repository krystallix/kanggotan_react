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
  deleteRamadhanPanitia,
  getAllDataRismaClient,
  getRamadhanEdisiAllClient,
  getRamadhanPanitiaByYearClient,
  getRamadhanPiketByYearClient,
  insertRamadhanPanitia,
  updateRamadhanPanitia,
  upsertRamadhanEdisi,
} from "@/lib/supabase/queries-client"
import type { DataRisma } from "@/types/data-risma"
import RismaMemberCombobox from "@/components/dashboard/risma-member-combobox"
import RamadhanPiketGrid from "@/components/dashboard/ramadhan-piket-grid"
import { formatHijriYear, getCurrentHijriYear } from "@/types/haul-order"
import type {
  RamadhanEdisi,
  RamadhanPanitia,
  RamadhanPiket,
} from "@/types/ramadhan"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
} from "lucide-react"

type TabKey = "piket" | "panitia" | "edisi"

export default function RamadhanManager() {
  const currentHijri = getCurrentHijriYear()
  const [selectedHijri, setSelectedHijri] = useState<number>(currentHijri)
  const [edisiList, setEdisiList] = useState<RamadhanEdisi[]>([])
  const [piketList, setPiketList] = useState<RamadhanPiket[]>([])
  const [panitiaList, setPanitiaList] = useState<RamadhanPanitia[]>([])
  const [rismaMembers, setRismaMembers] = useState<DataRisma[]>([])
  const [tab, setTab] = useState<TabKey>("piket")
  const [loading, setLoading] = useState(true)

  // Edisi form state
  const [edisiForm, setEdisiForm] = useState({
    tema: `Semarak Ramadhan ${formatHijriYear(currentHijri)}`,
    deskripsi: "",
    tanggal_mulai: "",
    tanggal_selesai: "",
    lokasi: "Masjid At-Ta'awun Kanggotan Lor",
    is_published: true,
  })
  const [savingEdisi, setSavingEdisi] = useState(false)

  // New Hijri Year dialog
  const [newYearOpen, setNewYearOpen] = useState(false)
  const [newYearInput, setNewYearInput] = useState(String(currentHijri + 1))

  // Panitia Modal state
  const [panitiaModalOpen, setPanitiaModalOpen] = useState(false)
  const [editingPanitia, setEditingPanitia] = useState<RamadhanPanitia | null>(null)
  const [savingPanitia, setSavingPanitia] = useState(false)
  const [panitiaForm, setPanitiaForm] = useState({
    nama: "",
    jabatan: "",
    seksi: "",
    kontak: "",
    catatan: "",
    sort_order: 0,
  })

  const loadData = useCallback(async (hijriToLoad: number) => {
    setLoading(true)
    try {
      const [allEdisi, pikets, panitias] = await Promise.all([
        getRamadhanEdisiAllClient(),
        getRamadhanPiketByYearClient(hijriToLoad),
        getRamadhanPanitiaByYearClient(hijriToLoad),
      ])
      setEdisiList(allEdisi)
      setPiketList(pikets)
      setPanitiaList(panitias)

      const activeEdisi = allEdisi.find((e) => e.hijri_year === hijriToLoad)
      setEdisiForm({
        tema: activeEdisi?.tema || `Semarak Ramadhan ${formatHijriYear(hijriToLoad)}`,
        deskripsi: activeEdisi?.deskripsi || "",
        tanggal_mulai: activeEdisi?.tanggal_mulai || "",
        tanggal_selesai: activeEdisi?.tanggal_selesai || "",
        lokasi: activeEdisi?.lokasi || "Masjid At-Ta'awun Kanggotan Lor",
        is_published: activeEdisi?.is_published ?? true,
      })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memuat data Ramadhan"
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData(selectedHijri)
    }, 0)
    return () => clearTimeout(timer)
  }, [loadData, selectedHijri])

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
    new Set([currentHijri, selectedHijri, ...edisiList.map((e) => e.hijri_year)])
  ).sort((a, b) => b - a)

  const ensureEdisiExists = useCallback(async () => {
    await upsertRamadhanEdisi({
      hijri_year: selectedHijri,
      masehi_year: new Date().getFullYear(),
      tema: edisiForm.tema || `Semarak Ramadhan ${formatHijriYear(selectedHijri)}`,
      deskripsi: edisiForm.deskripsi || null,
      tanggal_mulai: edisiForm.tanggal_mulai || null,
      tanggal_selesai: edisiForm.tanggal_selesai || null,
      lokasi: edisiForm.lokasi || "Masjid At-Ta'awun Kanggotan Lor",
      is_published: edisiForm.is_published,
    })
  }, [edisiForm, selectedHijri])

  const handleSaveEdisi = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!edisiForm.tema.trim()) {
      toast.error("Tema Ramadhan wajib diisi")
      return
    }
    setSavingEdisi(true)
    try {
      await ensureEdisiExists()
      toast.success(`Info Ramadhan ${formatHijriYear(selectedHijri)} tersimpan`)
      await loadData(selectedHijri)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan edisi")
    } finally {
      setSavingEdisi(false)
    }
  }

  const handleCreateNewYear = async () => {
    const parsed = Number(newYearInput)
    if (!Number.isInteger(parsed) || parsed < 1400 || parsed > 1600) {
      toast.error("Masukkan tahun Hijriah yang valid (1400–1600)")
      return
    }
    try {
      await upsertRamadhanEdisi({
        hijri_year: parsed,
        tema: `Semarak Ramadhan ${formatHijriYear(parsed)}`,
        lokasi: "Masjid At-Ta'awun Kanggotan Lor",
        is_published: true,
      })
      setNewYearOpen(false)
      setSelectedHijri(parsed)
      toast.success(`Edisi Ramadhan ${formatHijriYear(parsed)} siap dikelola`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat edisi baru")
    }
  }

  const openAddPanitia = () => {
    setEditingPanitia(null)
    setPanitiaForm({
      nama: "",
      jabatan: "",
      seksi: "",
      kontak: "",
      catatan: "",
      sort_order: panitiaList.length + 1,
    })
    setPanitiaModalOpen(true)
  }

  const openEditPanitia = (p: RamadhanPanitia) => {
    setEditingPanitia(p)
    setPanitiaForm({
      nama: p.nama,
      jabatan: p.jabatan,
      seksi: p.seksi || "",
      kontak: p.kontak || "",
      catatan: p.catatan || "",
      sort_order: p.sort_order,
    })
    setPanitiaModalOpen(true)
  }

  const handleSavePanitia = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!panitiaForm.nama.trim() || !panitiaForm.jabatan.trim()) {
      toast.error("Nama dan jabatan panitia wajib diisi")
      return
    }
    setSavingPanitia(true)
    try {
      await ensureEdisiExists()
      if (editingPanitia) {
        await updateRamadhanPanitia(editingPanitia.id, {
          nama: panitiaForm.nama,
          jabatan: panitiaForm.jabatan,
          seksi: panitiaForm.seksi,
          kontak: panitiaForm.kontak || null,
          catatan: panitiaForm.catatan || null,
          sort_order: Number(panitiaForm.sort_order) || 0,
        })
        toast.success("Data panitia diperbarui")
      } else {
        await insertRamadhanPanitia({
          hijri_year: selectedHijri,
          nama: panitiaForm.nama,
          jabatan: panitiaForm.jabatan,
          seksi: panitiaForm.seksi,
          kontak: panitiaForm.kontak || null,
          catatan: panitiaForm.catatan || null,
          sort_order: Number(panitiaForm.sort_order) || 0,
        })
        toast.success("Panitia baru ditambahkan")
      }
      setPanitiaModalOpen(false)
      await loadData(selectedHijri)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan panitia")
    } finally {
      setSavingPanitia(false)
    }
  }

  const handleDeletePanitia = async (p: RamadhanPanitia) => {
    if (!confirm(`Hapus panitia "${p.nama} (${p.jabatan})"?`)) return
    try {
      await deleteRamadhanPanitia(p.id)
      toast.success("Panitia dihapus")
      await loadData(selectedHijri)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus panitia")
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Ramadhan {formatHijriYear(selectedHijri)}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Kelola jadwal piket Ramadhan per hari dan susunan panitia Ramadhan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={String(selectedHijri)}
            onValueChange={(v) => setSelectedHijri(Number(v))}
          >
            <SelectTrigger className="h-8 w-[112px] bg-card text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {formatHijriYear(y)}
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
            onClick={() => void loadData(selectedHijri)}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            Muat Ulang
          </Button>

          <Link
            href={`/ramadhan?year=${selectedHijri}`}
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
            { key: "piket" as const, label: `Piket Ramadhan (${piketList.length})`, icon: ClipboardList },
            { key: "panitia" as const, label: `Panitia Ramadhan (${panitiaList.length})`, icon: Users },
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
          {tab === "panitia" && (
            <Button size="sm" onClick={openAddPanitia} className="h-8 gap-1.5 text-xs">
              <Plus className="size-3.5" />
              Tambah Panitia
            </Button>
          )}
        </div>
      </div>

      {/* TAB 1: PIKET RAMADHAN (Tabel Editable 7 Hari x 20 Baris) */}
      {tab === "piket" && (
        <section>
          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card py-14 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat tabel piket Ramadhan...
            </div>
          ) : (
            <RamadhanPiketGrid
              hijriYear={selectedHijri}
              piketList={piketList}
              rismaMembers={rismaMembers}
              ensureEdisiExists={ensureEdisiExists}
              onPiketListChange={setPiketList}
            />
          )}
        </section>
      )}

      {/* TAB 2: PANITIA RAMADHAN */}
      {tab === "panitia" && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat susunan panitia...
            </div>
          ) : panitiaList.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Users className="mx-auto mb-2 size-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">
                Belum ada panitia untuk Ramadhan {formatHijriYear(selectedHijri)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tambahkan Ketua Panitia, Sekretaris, Koordinator Takjil, Zakat Fitrah, dll.
              </p>
              <Button size="sm" onClick={openAddPanitia} className="mt-4 gap-1.5 text-xs">
                <Plus className="size-3.5" />
                Tambah Panitia Pertama
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {panitiaList.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {p.nama}
                      </span>
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {p.jabatan}
                      </span>
                      {p.seksi && (
                        <span className="text-xs text-muted-foreground">
                          · {p.seksi}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {p.kontak && <span className="font-mono">WA: {p.kontak}</span>}
                      {p.catatan && <span>{p.catatan}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditPanitia(p)}
                      className="size-8"
                      aria-label={`Edit ${p.nama}`}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void handleDeletePanitia(p)}
                      className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus ${p.nama}`}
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
                placeholder={`Semarak Ramadhan ${formatHijriYear(selectedHijri)}`}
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
                placeholder="Rangkaian kegiatan dan piket Ramadhan Masjid At-Ta'awun Kanggotan Lor..."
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
                <FieldLabel className="text-xs">Lokasi</FieldLabel>
                <Input
                  value={edisiForm.lokasi}
                  onChange={(e) =>
                    setEdisiForm((prev) => ({ ...prev, lokasi: e.target.value }))
                  }
                  placeholder="Masjid At-Ta'awun Kanggotan Lor"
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
              Tampilkan di halaman publik `/ramadhan`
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

      {/* Modal Tambah Tahun Hijriah */}
      <Dialog open={newYearOpen} onOpenChange={setNewYearOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Tambah Edisi Ramadhan (Hijriah)</DialogTitle>
            <DialogDescription>
              Masukkan angka tahun Hijriah (contoh: 1448).
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            value={newYearInput}
            onChange={(e) => setNewYearInput(e.target.value)}
            min={1400}
            max={1600}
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

      {/* Modal Tambah / Edit Panitia */}
      <Dialog open={panitiaModalOpen} onOpenChange={setPanitiaModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPanitia ? "Edit Panitia Ramadhan" : "Tambah Panitia Ramadhan"}
            </DialogTitle>
            <DialogDescription>
              Susunan panitia Ramadhan {formatHijriYear(selectedHijri)}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePanitia} className="space-y-3">
            <Field>
              <FieldLabel className="text-xs">Nama Lengkap *</FieldLabel>
              <RismaMemberCombobox
                value={panitiaForm.nama}
                onChange={(val) =>
                  setPanitiaForm((p) => ({ ...p, nama: val }))
                }
                members={rismaMembers}
                placeholder="Cari atau ketik nama anggota RISMA..."
                required
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">Jabatan / Peran *</FieldLabel>
                <Input
                  value={panitiaForm.jabatan}
                  onChange={(e) =>
                    setPanitiaForm((p) => ({ ...p, jabatan: e.target.value }))
                  }
                  placeholder="Ketua / Koordinator Takjil"
                  required
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Seksi / Bidang</FieldLabel>
                <Input
                  value={panitiaForm.seksi}
                  onChange={(e) =>
                    setPanitiaForm((p) => ({ ...p, seksi: e.target.value }))
                  }
                  placeholder="Inti / Takjil / Zakat"
                />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">No. WhatsApp</FieldLabel>
                <Input
                  value={panitiaForm.kontak}
                  onChange={(e) =>
                    setPanitiaForm((p) => ({ ...p, kontak: e.target.value }))
                  }
                  placeholder="081234567890"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Urutan Tampil</FieldLabel>
                <Input
                  type="number"
                  min={0}
                  value={panitiaForm.sort_order}
                  onChange={(e) =>
                    setPanitiaForm((p) => ({
                      ...p,
                      sort_order: Number(e.target.value),
                    }))
                  }
                />
              </Field>
            </div>
            <Field>
              <FieldLabel className="text-xs">Catatan (Opsional)</FieldLabel>
              <Input
                value={panitiaForm.catatan}
                onChange={(e) =>
                  setPanitiaForm((p) => ({ ...p, catatan: e.target.value }))
                }
                placeholder="Keterangan tambahan"
              />
            </Field>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPanitiaModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={savingPanitia}>
                {savingPanitia && (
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
