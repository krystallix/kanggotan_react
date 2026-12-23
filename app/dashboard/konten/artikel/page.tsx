"use client"

import { useEffect, useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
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
  deleteArtikel,
  getAllArtikelClient,
  insertArtikel,
  updateArtikel,
} from "@/lib/supabase/queries-client"
import { slugify } from "@/lib/slug"
import type { Artikel, ArtikelFormValues } from "@/types/organisasi"
import { toast } from "sonner"
import { AlertCircle, Loader2, Newspaper, Pencil, Plus, Trash2 } from "lucide-react"

const EMPTY_FORM: ArtikelFormValues = {
  slug: "",
  judul: "",
  ringkasan: "",
  konten: "",
  cover_url: "",
  penulis: "Pengurus RISMA",
  is_published: true,
}

export default function ArtikelDashboardPage() {
  const [list, setList] = useState<Artikel[]>([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState(false)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editItem, setEditItem] = useState<Artikel | null>(null)
  const [form, setForm] = useState<ArtikelFormValues>(EMPTY_FORM)

  const refresh = async () => {
    try {
      const data = await getAllArtikelClient()
      setList(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }

  useEffect(() => {
    let active = true
    getAllArtikelClient()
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
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  const openEdit = (item: Artikel) => {
    setEditItem(item)
    setForm({
      slug: item.slug,
      judul: item.judul,
      ringkasan: item.ringkasan || "",
      konten: item.konten,
      cover_url: item.cover_url || "",
      penulis: item.penulis,
      is_published: item.is_published,
    })
    setOpen(true)
  }

  const handleSave = async () => {
    if (!form.judul.trim() || !form.konten.trim()) {
      toast.error("Judul dan isi artikel wajib diisi")
      return
    }
    const finalSlug = (form.slug.trim() || slugify(form.judul)).trim()
    if (!finalSlug) {
      toast.error("Slug tidak valid")
      return
    }

    setSaving(true)
    try {
      const payload = { ...form, slug: finalSlug }
      if (editItem) {
        await updateArtikel(editItem.id, payload, editItem.published_at)
        toast.success("Artikel diperbarui")
      } else {
        await insertArtikel(payload)
        toast.success("Artikel ditambahkan")
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan artikel")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteArtikel(id)
      toast.success("Artikel dihapus")
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus artikel")
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Berita &amp; artikel
            </h1>
            <p className="text-xs text-muted-foreground">
              {list.length > 0
                ? `${list.length} artikel terdaftar`
                : "Kelola tulisan dan kabar kegiatan untuk halaman Blog."}
            </p>
          </div>
          <Button size="sm" onClick={openAdd}>
            <Plus className="mr-1.5 size-3.5" />
            Tulis artikel
          </Button>
        </div>

        {dbError && !loading && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <p>
              Tabel <code className="font-mono">artikel</code> belum ada. Jalankan skrip di{" "}
              <code className="font-mono">sql-organisasi.md</code> di Supabase SQL Editor.
            </p>
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 text-xs font-semibold">Judul</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Penulis</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Status</TableHead>
                <TableHead className="h-9 w-20 text-right text-xs font-semibold">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                    Memuat artikel...
                  </TableCell>
                </TableRow>
              ) : list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4}>
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <Newspaper className="mb-2 size-7 text-muted-foreground/40" />
                      <p className="text-sm font-medium text-foreground">Belum ada artikel</p>
                      <p className="mt-0.5 mb-3 text-xs text-muted-foreground">
                        Mulai tulis berita atau catatan kegiatan pertama.
                      </p>
                      <Button variant="outline" size="sm" onClick={openAdd}>
                        <Plus className="mr-1.5 size-3.5" />
                        Tulis artikel
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                list.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="py-2.5">
                      <p className="text-sm font-medium text-foreground">{item.judul}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">/{item.slug}</p>
                    </TableCell>
                    <TableCell className="py-2.5 text-xs text-muted-foreground">
                      {item.penulis}
                    </TableCell>
                    <TableCell className="py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.is_published
                            ? "bg-primary/10 text-primary"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {item.is_published ? "Terbit" : "Draft"}
                      </span>
                    </TableCell>
                    <TableCell className="py-2.5 text-right">
                      <div className="flex justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(item)}
                          className="size-7"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(item.id)}
                          className="size-7 hover:bg-destructive/10 hover:text-destructive"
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
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle className="text-base">
                {editItem ? "Edit artikel" : "Tulis artikel baru"}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup className="gap-3 py-1">
              <Field>
                <FieldLabel className="text-xs">Judul</FieldLabel>
                <Input
                  value={form.judul}
                  onChange={(e) => {
                    const judul = e.target.value
                    setForm((f) => ({
                      ...f,
                      judul,
                      slug: editItem ? f.slug : slugify(judul),
                    }))
                  }}
                  placeholder="Judul berita atau tulisan"
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel className="text-xs">Slug URL</FieldLabel>
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                    placeholder="judul-artikel"
                    className="font-mono text-xs"
                  />
                </Field>
                <Field>
                  <FieldLabel className="text-xs">Penulis</FieldLabel>
                  <Input
                    value={form.penulis}
                    onChange={(e) => setForm((f) => ({ ...f, penulis: e.target.value }))}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel className="text-xs">URL gambar cover (opsional)</FieldLabel>
                <Input
                  type="url"
                  value={form.cover_url}
                  onChange={(e) => setForm((f) => ({ ...f, cover_url: e.target.value }))}
                  placeholder="https://..."
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Ringkasan singkat</FieldLabel>
                <Textarea
                  rows={2}
                  value={form.ringkasan}
                  onChange={(e) => setForm((f) => ({ ...f, ringkasan: e.target.value }))}
                  placeholder="Ringkasan 1-2 kalimat untuk pratinjau"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Isi artikel</FieldLabel>
                <Textarea
                  rows={7}
                  value={form.konten}
                  onChange={(e) => setForm((f) => ({ ...f, konten: e.target.value }))}
                  placeholder="Tulis isi artikel di sini (pisahkan paragraf dengan baris kosong)..."
                />
              </Field>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
                  className="size-4 accent-primary"
                />
                <span>Publikasikan langsung ke halaman Blog</span>
              </label>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                Simpan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashLayout>
  )
}
