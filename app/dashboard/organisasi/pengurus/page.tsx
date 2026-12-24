"use client"

import { useEffect, useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  deletePengurus,
  getAllPengurusClient,
  insertPengurus,
  updatePengurus,
} from "@/lib/supabase/queries-client"
import type { Pengurus, PengurusFormValues } from "@/types/organisasi"
import { toast } from "sonner"
import { AlertCircle, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react"

const EMPTY_FORM: PengurusFormValues = {
  nama: "",
  jabatan: "",
  divisi: "Pengurus Inti",
  periode: "2025–2027",
  kontak: "",
  sort_order: 0,
  is_active: true,
}

export default function PengurusDashboardPage() {
  const [list, setList] = useState<Pengurus[]>([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState(false)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editItem, setEditItem] = useState<Pengurus | null>(null)
  const [form, setForm] = useState<PengurusFormValues>(EMPTY_FORM)

  const refresh = async () => {
    try {
      const data = await getAllPengurusClient()
      setList(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }

  useEffect(() => {
    let active = true
    getAllPengurusClient()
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
  }, [])

  const openAdd = () => {
    setEditItem(null)
    setForm({
      ...EMPTY_FORM,
      sort_order: list.length + 1,
    })
    setOpen(true)
  }

  const openEdit = (item: Pengurus) => {
    setEditItem(item)
    setForm({
      nama: item.nama,
      jabatan: item.jabatan,
      divisi: item.divisi || "Pengurus Inti",
      periode: item.periode || "",
      kontak: item.kontak || "",
      sort_order: item.sort_order,
      is_active: item.is_active,
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.nama.trim() || !form.jabatan.trim()) {
      toast.error("Nama dan jabatan wajib diisi")
      return
    }
    setSaving(true)
    try {
      if (editItem) {
        await updatePengurus(editItem.id, form)
        toast.success("Data pengurus diperbarui")
      } else {
        await insertPengurus(form)
        toast.success("Pengurus berhasil ditambahkan")
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data pengurus")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deletePengurus(id)
      toast.success("Pengurus dihapus")
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus pengurus")
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Struktur pengurus
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {list.length > 0
                ? `${list.length} pengurus terdaftar`
                : "Kelola susunan pengurus yang tampil di halaman Profil Organisasi."}
            </p>
          </div>
          <Button size="sm" onClick={openAdd} className="shrink-0">
            <Plus className="mr-1.5 size-3.5" />
            Tambah pengurus
          </Button>
        </div>

        {dbError && !loading && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Tabel pengurus belum ditemukan</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Jalankan skrip SQL di <code className="font-mono">sql-organisasi.md</code> melalui Supabase SQL Editor terlebih dahulu.
              </p>
            </div>
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 w-14 text-xs font-semibold text-foreground">No</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">Nama</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">Jabatan</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">Divisi</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">Periode</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-foreground">Status</TableHead>
                <TableHead className="h-9 w-20 text-right text-xs font-semibold text-foreground">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                    Memuat data pengurus...
                  </TableCell>
                </TableRow>
              ) : list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Users className="mb-3 size-10 text-muted-foreground/40" />
                      <p className="text-base font-semibold text-foreground">
                        Belum ada data pengurus
                      </p>
                      <p className="mt-1 mb-4 text-sm text-muted-foreground">
                        Tambahkan pengurus inti atau seksi bidang RISMA.
                      </p>
                      <Button variant="outline" size="sm" onClick={openAdd}>
                        <Plus className="mr-1.5 size-4" />
                        Tambah pengurus
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                list.map((item) => (
                  <TableRow key={item.id} className="group">
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {item.sort_order}
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">{item.nama}</TableCell>
                    <TableCell className="text-sm text-foreground">{item.jabatan}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.divisi}</TableCell>
                    <TableCell className="text-sm text-muted-foreground tabular-nums">
                      {item.periode || "—"}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          item.is_active
                            ? "bg-primary/10 text-primary"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {item.is_active ? "Aktif" : "Nonaktif"}
                      </span>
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
                          onClick={() => handleDelete(item.id)}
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

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editItem ? "Edit pengurus" : "Tambah pengurus"}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup className="gap-4 py-2">
              <Field>
                <FieldLabel>Nama lengkap</FieldLabel>
                <Input
                  value={form.nama}
                  onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                  placeholder="mis. Andi Dwi"
                />
              </Field>
              <Field>
                <FieldLabel>Jabatan</FieldLabel>
                <Input
                  value={form.jabatan}
                  onChange={(e) => setForm((f) => ({ ...f, jabatan: e.target.value }))}
                  placeholder="mis. Ketua, Sekretaris, Seksi Humas"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel>Divisi / kelompok</FieldLabel>
                  <Input
                    value={form.divisi}
                    onChange={(e) => setForm((f) => ({ ...f, divisi: e.target.value }))}
                    placeholder="Pengurus Inti"
                  />
                </Field>
                <Field>
                  <FieldLabel>Periode</FieldLabel>
                  <Input
                    value={form.periode}
                    onChange={(e) => setForm((f) => ({ ...f, periode: e.target.value }))}
                    placeholder="2025–2027"
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel>Urutan tampil</FieldLabel>
                  <Input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel>Status</FieldLabel>
                  <label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, is_active: e.target.checked }))
                      }
                      className="size-4 accent-primary"
                    />
                    <span>Aktif ditampilkan</span>
                  </label>
                </Field>
              </div>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashLayout>
  )
}
