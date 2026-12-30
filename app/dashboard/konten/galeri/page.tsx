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
  deleteGaleri,
  getAllGaleriClient,
  insertGaleri,
  updateGaleri,
  uploadSponsorFile,
} from "@/lib/supabase/queries-client"
import type { GaleriFormValues, GaleriItem } from "@/types/organisasi"
import { toast } from "sonner"
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Images,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react"
import {
  isGoogleDriveFileUrl,
  isGoogleDriveFolderUrl,
  resolveGalleryImageUrl,
} from "@/lib/google-drive"

type DrivePreviewState =
  | { status: "idle"; url?: string }
  | { status: "loading"; url: string }
  | {
      status: "ok"
      url: string
      total: number
      preview: Array<{ id: string; name: string; thumbUrl: string }>
    }
  | { status: "error"; url: string; message: string }

const EMPTY_FORM: GaleriFormValues = {
  judul: "",
  deskripsi: "",
  image_url: "",
  kategori: "",
  tanggal: "",
  is_published: true,
}

export default function GaleriDashboardPage() {
  const [list, setList] = useState<GaleriItem[]>([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState(false)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [editItem, setEditItem] = useState<GaleriItem | null>(null)
  const [form, setForm] = useState<GaleriFormValues>(EMPTY_FORM)
  const [drivePreview, setDrivePreview] = useState<DrivePreviewState>({
    status: "idle",
  })

  useEffect(() => {
    const url = form.image_url.trim()
    if (!open || !isGoogleDriveFolderUrl(url)) {
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      setDrivePreview({ status: "loading", url })
      try {
        const res = await fetch(
          `/api/dashboard/galeri/drive-preview?url=${encodeURIComponent(url)}`
        )
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) {
          setDrivePreview({
            status: "error",
            url,
            message:
              data.error ||
              "Folder tidak dapat dibaca. Pastikan akses diset 'Siapa saja yang memiliki link'.",
          })
          return
        }
        setDrivePreview({
          status: "ok",
          url,
          total: Number(data.total ?? 0),
          preview: Array.isArray(data.preview) ? data.preview : [],
        })
      } catch {
        if (!cancelled) {
          setDrivePreview({
            status: "error",
            url,
            message: "Gagal memeriksa folder Google Drive.",
          })
        }
      }
    }, 450)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [form.image_url, open])

  const activeDrivePreview: DrivePreviewState =
    open &&
    isGoogleDriveFolderUrl(form.image_url) &&
    drivePreview.url === form.image_url.trim()
      ? drivePreview
      : { status: "idle" }

  const refresh = async () => {
    try {
      const data = await getAllGaleriClient()
      setList(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }

  useEffect(() => {
    let active = true
    getAllGaleriClient()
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

  const openEdit = (item: GaleriItem) => {
    setEditItem(item)
    setForm({
      judul: item.judul,
      deskripsi: item.deskripsi || "",
      image_url: item.image_url,
      kategori: item.kategori || "",
      tanggal: item.tanggal || "",
      is_published: item.is_published,
    })
    setOpen(true)
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadSponsorFile(file)
      setForm((f) => ({ ...f, image_url: url }))
      toast.success("Foto berhasil diunggah")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah foto")
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  const handleSave = async () => {
    if (!form.judul.trim() || !form.image_url.trim()) {
      toast.error("Judul dan URL/foto wajib diisi")
      return
    }
    setSaving(true)
    try {
      if (editItem) {
        await updateGaleri(editItem.id, form)
        toast.success("Foto galeri diperbarui")
      } else {
        await insertGaleri(form)
        toast.success("Foto ditambahkan ke galeri")
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan galeri")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteGaleri(id)
      toast.success("Foto dihapus")
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus foto")
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Galeri dokumentasi
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {list.length > 0
                ? `${list.length} foto dokumentasi`
                : "Kelola foto dokumentasi untuk halaman Galeri."}
            </p>
          </div>
          <Button size="sm" onClick={openAdd}>
            <Plus className="mr-1.5 size-3.5" />
            Tambah foto
          </Button>
        </div>

        {dbError && !loading && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <p>
              Tabel <code className="font-mono">galeri</code> belum ada. Jalankan skrip di{" "}
              <code className="font-mono">sql-organisasi.md</code> di Supabase SQL Editor.
            </p>
          </div>
        )}

        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 w-16 text-xs font-semibold">Foto</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Judul</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Kategori</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Tanggal</TableHead>
                <TableHead className="h-9 text-xs font-semibold">Status</TableHead>
                <TableHead className="h-9 w-20 text-right text-xs font-semibold">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                    Memuat galeri...
                  </TableCell>
                </TableRow>
              ) : list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <Images className="mb-2 size-7 text-muted-foreground/40" />
                      <p className="text-sm font-medium text-foreground">Belum ada foto galeri</p>
                      <p className="mt-0.5 mb-3 text-xs text-muted-foreground">
                        Unggah dokumentasi kegiatan pertama RISMA.
                      </p>
                      <Button variant="outline" size="sm" onClick={openAdd}>
                        <Plus className="mr-1.5 size-3.5" />
                        Tambah foto
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                list.map((item) => {
                  const isFolder = isGoogleDriveFolderUrl(item.image_url)
                  const thumbSrc = resolveGalleryImageUrl(item.image_url, 200)
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="py-2">
                        {isFolder ? (
                          <div
                            title="Album Folder Google Drive"
                            className="flex size-10 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary"
                          >
                            <FolderOpen className="size-4" />
                          </div>
                        ) : (
                          <img
                            src={thumbSrc}
                            alt={item.judul}
                            referrerPolicy="no-referrer"
                            className="size-10 rounded-md border border-border object-cover"
                          />
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground">{item.judul}</p>
                          {isFolder && (
                            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                              Album Drive
                            </span>
                          )}
                        </div>
                        {item.deskripsi && (
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {item.deskripsi}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-2 text-xs text-muted-foreground">
                        {item.kategori || "—"}
                      </TableCell>
                      <TableCell className="py-2 text-sm text-muted-foreground tabular-nums">
                        {item.tanggal || "—"}
                      </TableCell>
                      <TableCell className="py-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            item.is_published
                              ? "bg-primary/10 text-primary"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {item.is_published ? "Tampil" : "Draft"}
                        </span>
                      </TableCell>
                      <TableCell className="py-2 text-right">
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
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">
                {editItem ? "Edit foto galeri" : "Tambah foto galeri"}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup className="gap-3 py-1">
              <Field>
                <FieldLabel className="text-xs">Judul foto</FieldLabel>
                <Input
                  value={form.judul}
                  onChange={(e) => setForm((f) => ({ ...f, judul: e.target.value }))}
                  placeholder="mis. Pengajian Akbar Sya'ban"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">
                  Foto atau Folder Google Drive (upload / URL)
                </FieldLabel>
                <div className="flex gap-2">
                  <Input
                    type="url"
                    value={form.image_url}
                    onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                    placeholder="https://... atau link file/folder Google Drive"
                  />
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-secondary px-3 text-xs font-medium hover:bg-muted">
                    {uploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={handleUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Mendukung upload foto, link file Google Drive, atau link folder Google Drive
                  untuk membuat album otomatis (akses: Siapa saja yang memiliki link).
                </p>

                {isGoogleDriveFileUrl(form.image_url) && (
                  <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-secondary/40 p-2 text-xs text-muted-foreground">
                    <img
                      src={resolveGalleryImageUrl(form.image_url, 200)}
                      alt="Pratinjau Drive"
                      referrerPolicy="no-referrer"
                      className="size-10 rounded border border-border object-cover"
                    />
                    <span>Link file Google Drive terdeteksi otomatis.</span>
                  </div>
                )}

                {activeDrivePreview.status === "loading" && (
                  <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    <span>Memeriksa folder Google Drive...</span>
                  </div>
                )}

                {activeDrivePreview.status === "error" && (
                  <div className="mt-1.5 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                    <span>{activeDrivePreview.message}</span>
                  </div>
                )}

                {activeDrivePreview.status === "ok" && (
                  <div className="mt-1.5 space-y-2 rounded-lg border border-primary/25 bg-primary/5 p-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span>
                        Album Google Drive valid • {activeDrivePreview.total} foto ditemukan
                      </span>
                    </div>
                    {activeDrivePreview.preview.length > 0 && (
                      <div className="grid grid-cols-4 gap-1.5">
                        {activeDrivePreview.preview.map((img) => (
                          <img
                            key={img.id}
                            src={img.thumbUrl}
                            alt={img.name}
                            referrerPolicy="no-referrer"
                            className="aspect-square w-full rounded border border-border object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel className="text-xs">Kategori</FieldLabel>
                  <Input
                    value={form.kategori}
                    onChange={(e) => setForm((f) => ({ ...f, kategori: e.target.value }))}
                    placeholder="mis. Keagamaan"
                  />
                </Field>
                <Field>
                  <FieldLabel className="text-xs">Tanggal</FieldLabel>
                  <Input
                    type="date"
                    value={form.tanggal}
                    onChange={(e) => setForm((f) => ({ ...f, tanggal: e.target.value }))}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel className="text-xs">Deskripsi (opsional)</FieldLabel>
                <Textarea
                  rows={2}
                  value={form.deskripsi}
                  onChange={(e) => setForm((f) => ({ ...f, deskripsi: e.target.value }))}
                  placeholder="Keterangan singkat foto"
                />
              </Field>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm((f) => ({ ...f, is_published: e.target.checked }))}
                  className="size-4 accent-primary"
                />
                <span>Tampilkan di halaman Galeri publik</span>
              </label>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving || uploading}>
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
