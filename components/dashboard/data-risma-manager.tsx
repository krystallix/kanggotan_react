"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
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
import {
  deleteDataRisma,
  getDataRismaByKategoriClient,
  insertDataRisma,
  updateDataRisma,
} from "@/lib/supabase/queries-client"
import {
  DATA_RISMA_KATEGORI_LIST,
  DATA_RISMA_META,
  type DataRisma,
  type DataRismaFormValues,
  type DataRismaKategori,
} from "@/types/data-risma"
import { toast } from "sonner"
import {
  AlertCircle,
  Download,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react"

interface DataRismaManagerProps {
  kategori: DataRismaKategori
}

export default function DataRismaManager({ kategori }: DataRismaManagerProps) {
  const meta = DATA_RISMA_META[kategori]

  const [list, setList] = useState<DataRisma[]>([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState(false)

  const [search, setSearch] = useState("")
  const [rtFilter, setRtFilter] = useState("all")

  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editItem, setEditItem] = useState<DataRisma | null>(null)
  const [form, setForm] = useState<DataRismaFormValues>({
    kategori,
    nama: "",
    rt: "",
    role: "",
  })

  const [deleteTarget, setDeleteTarget] = useState<DataRisma | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const data = await getDataRismaByKategoriClient(kategori)
      setList(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }, [kategori])

  useEffect(() => {
    let active = true
    getDataRismaByKategoriClient(kategori)
      .then((data) => {
        if (!active) return
        setList(data)
        setDbError(false)
      })
      .catch(() => {
        if (active) setDbError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [kategori])

  const rtOptions = useMemo(() => {
    const unique = Array.from(
      new Set(list.map((item) => item.rt.trim()).filter(Boolean))
    )
    return unique.sort((a, b) => a.localeCompare(b, "id", { numeric: true }))
  }, [list])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((item) => {
      if (rtFilter !== "all" && item.rt.trim() !== rtFilter) return false
      if (!q) return true
      return (
        item.nama.toLowerCase().includes(q) ||
        item.rt.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q)
      )
    })
  }, [list, search, rtFilter])

  const openAdd = () => {
    setEditItem(null)
    setForm({
      kategori,
      nama: "",
      rt: "",
      role: "",
    })
    setOpen(true)
  }

  const openEdit = (item: DataRisma) => {
    setEditItem(item)
    setForm({
      kategori: item.kategori,
      nama: item.nama,
      rt: item.rt || "",
      role: item.role || "",
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.nama.trim()) {
      toast.error("Nama wajib diisi")
      return
    }
    setSaving(true)
    try {
      if (editItem) {
        await updateDataRisma(editItem.id, form)
        toast.success(
          form.kategori !== kategori
            ? `Data ${form.nama.trim()} dipindahkan ke ${DATA_RISMA_META[form.kategori].label}`
            : `Data ${meta.label} diperbarui`
        )
      } else {
        await insertDataRisma(form)
        toast.success(`Data ${meta.label} berhasil ditambahkan`)
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Gagal menyimpan data ${meta.label}`
      )
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteDataRisma(deleteTarget.id)
      toast.success(`Data ${deleteTarget.nama} dihapus`)
      setDeleteTarget(null)
      await refresh()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Gagal menghapus data ${meta.label}`
      )
    } finally {
      setDeleting(false)
    }
  }

  const handleExportExcel = async () => {
    if (filteredList.length === 0) {
      toast.info("Tidak ada data untuk di-export")
      return
    }
    setExporting(true)
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser")
      const headerRow = [
        { value: "No", fontWeight: "bold" as const },
        { value: "Nama", fontWeight: "bold" as const },
        { value: "RT", fontWeight: "bold" as const },
        { value: "Role", fontWeight: "bold" as const },
      ]
      const bodyRows = filteredList.map((item, idx) => [
        { type: Number, value: idx + 1 },
        { type: String, value: item.nama },
        { type: String, value: item.rt || "-" },
        { type: String, value: item.role || "-" },
      ])

      await writeXlsxFile([headerRow, ...bodyRows], {
        columns: [{ width: 6 }, { width: 28 }, { width: 14 }, { width: 26 }],
        sheet: meta.title,
      }).toFile(`Data_${meta.label}.xlsx`)
      toast.success(`Berhasil mengunduh Data_${meta.label}.xlsx`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengexport Excel")
    } finally {
      setExporting(false)
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {meta.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              {list.length > 0
                ? `${list.length} data terdaftar di ${meta.label}`
                : meta.description}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {list.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportExcel}
                disabled={exporting}
                className="shrink-0"
              >
                {exporting ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Download className="mr-1.5 size-3.5" />
                )}
                Export Excel
              </Button>
            )}
            <Button size="sm" onClick={openAdd} className="shrink-0">
              <Plus className="mr-1.5 size-3.5" />
              Tambah {meta.label}
            </Button>
          </div>
        </div>

        {dbError && !loading && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Tabel data_risma belum ditemukan</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Jalankan skrip SQL di{" "}
                <code className="font-mono">sql-data-risma.sql</code> melalui
                Supabase SQL Editor terlebih dahulu.
              </p>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari nama, RT, atau role...`}
              className="h-9 bg-card pr-8 pl-8 text-sm"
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

          <Select value={rtFilter} onValueChange={setRtFilter}>
            <SelectTrigger className="h-9 w-[150px] bg-card text-sm">
              <SelectValue placeholder="Semua RT" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua RT</SelectItem>
              {rtOptions.map((rt) => (
                <SelectItem key={rt} value={rt}>
                  {rt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(search || rtFilter !== "all") && (
            <span className="text-xs text-muted-foreground tabular-nums">
              Menampilkan {filteredList.length} dari {list.length} data
            </span>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 w-14 text-xs font-semibold text-foreground">
                  No
                </TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Nama
                </TableHead>
                <TableHead className="h-9 w-36 text-xs font-semibold text-foreground">
                  RT
                </TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">
                  Role
                </TableHead>
                <TableHead className="h-9 w-24 text-right text-xs font-semibold text-foreground">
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
                    Memuat data {meta.label}...
                  </TableCell>
                </TableRow>
              ) : filteredList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Users className="mb-3 size-10 text-muted-foreground/40" />
                      <p className="text-base font-semibold text-foreground">
                        {list.length === 0
                          ? meta.emptyText
                          : "Data tidak ditemukan"}
                      </p>
                      <p className="mt-1 mb-4 text-sm text-muted-foreground">
                        {list.length === 0
                          ? meta.description
                          : "Coba ubah kata kunci pencarian atau filter RT."}
                      </p>
                      {list.length === 0 ? (
                        <Button variant="outline" size="sm" onClick={openAdd}>
                          <Plus className="mr-1.5 size-4" />
                          Tambah {meta.label}
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearch("")
                            setRtFilter("all")
                          }}
                        >
                          Reset filter
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredList.map((item, idx) => (
                  <TableRow key={item.id} className="group">
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      {item.nama}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {item.rt || "—"}
                    </TableCell>
                    <TableCell>
                      {item.role ? (
                        <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                          {item.role}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.nama}`}
                          className="size-8 hover:bg-secondary"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus ${item.nama}`}
                          className="size-8 hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Add / Edit Dialog */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editItem ? `Edit data ${meta.label}` : `Tambah data ${meta.label}`}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup className="gap-4 py-2">
              <Field>
                <FieldLabel>Nama</FieldLabel>
                <Input
                  value={form.nama}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nama: e.target.value }))
                  }
                  placeholder="Nama lengkap"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel>RT</FieldLabel>
                  <Input
                    value={form.rt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, rt: e.target.value }))
                    }
                    placeholder="mis. RT 01"
                  />
                </Field>
                <Field>
                  <FieldLabel>Kategori</FieldLabel>
                  <Select
                    value={form.kategori}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, kategori: v as DataRismaKategori }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Pilih kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {DATA_RISMA_KATEGORI_LIST.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <Field>
                <FieldLabel>Role</FieldLabel>
                <Input
                  value={form.role}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, role: e.target.value }))
                  }
                  placeholder={DATA_RISMA_META[form.kategori].rolePlaceholder}
                />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={Boolean(deleteTarget)}
          onOpenChange={(isOpen) => {
            if (!isOpen && !deleting) setDeleteTarget(null)
          }}
        >
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Hapus data {meta.label}?</DialogTitle>
              <DialogDescription>
                Data <span className="font-semibold text-foreground">{deleteTarget?.nama}</span>{" "}
                akan dihapus permanen dari daftar {meta.label}.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting && <Loader2 className="mr-2 size-4 animate-spin" />}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashLayout>
  )
}
