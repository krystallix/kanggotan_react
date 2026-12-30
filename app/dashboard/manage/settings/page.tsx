"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { createClient } from "@/lib/supabase/client"
import {
  deleteDokumenTtd,
  getDokumenTtdListClient,
  insertDokumenTtd,
  setDefaultDokumenTtd,
  uploadDokumenTtdImage,
} from "@/lib/supabase/queries-client"
import { useAuth } from "@/context/AuthProvider"
import type { DokumenTtd } from "@/types/dokumen-risma"
import { toast } from "sonner"
import {
  AlertCircle,
  KeyRound,
  Loader2,
  PenTool,
  RefreshCw,
  Save,
  Shield,
  Star,
  Trash2,
  Upload,
} from "lucide-react"

export default function ManageSettingsPage() {
  const { user, role: projectRole, fullName: projectName } = useAuth()
  const role = projectRole || "belum terdaftar"

  const [fullName, setFullName] = useState(projectName || "")
  const [savingProfile, setSavingProfile] = useState(false)

  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)

  const [revalidating, setRevalidating] = useState(false)

  // Tanda Tangan Global state
  const [ttdList, setTtdList] = useState<DokumenTtd[]>([])
  const [ttdLoading, setTtdLoading] = useState(true)
  const [ttdDbError, setTtdDbError] = useState(false)
  const [ttdNama, setTtdNama] = useState("")
  const [ttdJabatan, setTtdJabatan] = useState("Sekretaris")
  const [ttdFile, setTtdFile] = useState<File | null>(null)
  const [ttdIsDefault, setTtdIsDefault] = useState(false)
  const [uploadingTtd, setUploadingTtd] = useState(false)
  const [busyTtdId, setBusyTtdId] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const refreshTtd = useCallback(async () => {
    try {
      const data = await getDokumenTtdListClient()
      setTtdList(data)
      setTtdDbError(false)
    } catch {
      setTtdDbError(true)
    }
  }, [])

  useEffect(() => {
    let active = true
    getDokumenTtdListClient()
      .then((data) => {
        if (!active) return
        setTtdList(data)
        setTtdDbError(false)
      })
      .catch(() => {
        if (active) setTtdDbError(true)
      })
      .finally(() => {
        if (active) setTtdLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleUploadTtd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ttdNama.trim()) {
      toast.error("Nama pemilik tanda tangan wajib diisi")
      return
    }
    if (!ttdFile) {
      toast.error("Pilih file gambar tanda tangan (PNG disarankan)")
      return
    }
    setUploadingTtd(true)
    try {
      const imageUrl = await uploadDokumenTtdImage(ttdFile)
      await insertDokumenTtd({
        nama: ttdNama,
        jabatan: ttdJabatan,
        image_url: imageUrl,
        is_default: ttdIsDefault || ttdList.length === 0,
      })
      setTtdNama("")
      setTtdJabatan("Sekretaris")
      setTtdFile(null)
      setTtdIsDefault(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
      toast.success("Tanda tangan berhasil diunggah")
      await refreshTtd()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunggah tanda tangan"
      )
    } finally {
      setUploadingTtd(false)
    }
  }

  const handleSetDefaultTtd = async (id: number) => {
    setBusyTtdId(id)
    try {
      await setDefaultDokumenTtd(id)
      toast.success("Tanda tangan default diperbarui")
      await refreshTtd()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengatur default"
      )
    } finally {
      setBusyTtdId(null)
    }
  }

  const handleDeleteTtd = async (item: DokumenTtd) => {
    setBusyTtdId(item.id)
    try {
      await deleteDokumenTtd(item.id)
      toast.success(`Tanda tangan ${item.nama} dihapus`)
      await refreshTtd()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus tanda tangan"
      )
    } finally {
      setBusyTtdId(null)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      })
      if (error) throw error
      toast.success("Nama akun diperbarui")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui profil akun")
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error("Kata sandi baru minimal 8 karakter")
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi tidak cocok")
      return
    }
    setSavingPassword(true)
    try {
      const res = await fetch("/api/dashboard/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword }),
      })
      const json = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(json.error || "Gagal mengubah kata sandi")
      }
      setNewPassword("")
      setConfirmPassword("")
      toast.success("Kata sandi berhasil diperbarui")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah kata sandi")
    } finally {
      setSavingPassword(false)
    }
  }

  const handleRevalidate = async () => {
    setRevalidating(true)
    try {
      const res = await fetch("/api/admin/revalidate", { method: "POST" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal memperbarui cache")
      toast.success("Cache seluruh halaman publik berhasil diperbarui")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui cache")
    } finally {
      setRevalidating(false)
    }
  }

  return (
    <DashLayout>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="border-b border-border pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Pengaturan akun pengurus, tanda tangan surat global, kata sandi, dan cache situs publik.
          </p>
        </div>

        {/* Tanda Tangan Surat Global */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <PenTool className="size-4 text-primary" />
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Tanda Tangan Surat (Global)
              </h2>
              <p className="text-xs text-muted-foreground">
                Unggah gambar tanda tangan (PNG transparan disarankan) untuk digunakan di Undangan dan Surat Izin.
              </p>
            </div>
          </div>

          {ttdDbError && !ttdLoading && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <p>
                Tabel <code className="font-mono">dokumen_ttd</code> belum ditemukan. Jalankan{" "}
                <code className="font-mono">sql-dokumen-risma.sql</code> di Supabase SQL Editor.
              </p>
            </div>
          )}

          {/* List TTD */}
          <div className="mb-4 space-y-2">
            {ttdLoading ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Memuat daftar tanda tangan...
              </p>
            ) : ttdList.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                Belum ada tanda tangan tersimpan di database.
              </p>
            ) : (
              ttdList.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/30 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-24 items-center justify-center rounded-md border border-border bg-white p-1">
                      <Image
                        src={item.image_url}
                        alt={`Tanda tangan ${item.nama}`}
                        width={88}
                        height={44}
                        unoptimized
                        className="max-h-10 w-auto object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-foreground">
                          {item.nama}
                        </p>
                        {item.is_default && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.jabatan}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!item.is_default && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyTtdId === item.id}
                        onClick={() => handleSetDefaultTtd(item.id)}
                        className="h-8 text-xs"
                      >
                        <Star className="mr-1 size-3" />
                        Jadikan Default
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busyTtdId === item.id}
                      onClick={() => handleDeleteTtd(item)}
                      aria-label={`Hapus tanda tangan ${item.nama}`}
                      className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      {busyTtdId === item.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Upload Form */}
          <form
            onSubmit={handleUploadTtd}
            className="space-y-3 rounded-lg border border-border bg-background/60 p-3.5"
          >
            <p className="text-xs font-semibold text-foreground">
              Tambah Tanda Tangan Baru
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">Nama</FieldLabel>
                <Input
                  value={ttdNama}
                  onChange={(e) => setTtdNama(e.target.value)}
                  placeholder="mis. Aji Nursafiki"
                  className="h-9 bg-card text-sm"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Jabatan</FieldLabel>
                <Input
                  value={ttdJabatan}
                  onChange={(e) => setTtdJabatan(e.target.value)}
                  placeholder="Sekretaris"
                  className="h-9 bg-card text-sm"
                />
              </Field>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field className="flex-1">
                <FieldLabel className="text-xs">
                  File Gambar TTD (PNG/JPG/WebP, maks 2 MB)
                </FieldLabel>
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  onChange={(e) => setTtdFile(e.target.files?.[0] || null)}
                  className="h-9 bg-card text-xs file:mr-2 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-xs file:font-medium"
                />
              </Field>
              <Button
                type="submit"
                size="sm"
                disabled={uploadingTtd}
                className="h-9 shrink-0"
              >
                {uploadingTtd ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 size-3.5" />
                )}
                Unggah TTD
              </Button>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={ttdIsDefault}
                onChange={(e) => setTtdIsDefault(e.target.checked)}
                className="size-3.5 rounded border-border accent-primary"
              />
              <span>Jadikan tanda tangan default untuk surat baru</span>
            </label>
          </form>
        </section>

        {/* Info Akun */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">Profil akun</h2>
              <p className="text-xs text-muted-foreground">{user?.email || "—"}</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold capitalize text-primary">
              <Shield className="size-3" />
              {role}
            </span>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field className="flex-1">
              <FieldLabel className="text-xs">Nama tampilan</FieldLabel>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama pengurus"
              />
            </Field>
            <Button type="submit" size="sm" disabled={savingProfile} className="h-9 shrink-0">
              {savingProfile ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-3.5" />
              )}
              Simpan
            </Button>
          </form>
        </section>

        {/* Ubah Kata Sandi */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="size-4 text-primary" />
            <h2 className="text-sm font-bold text-foreground">Ganti kata sandi</h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <FieldGroup className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel className="text-xs">Kata sandi baru</FieldLabel>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Konfirmasi kata sandi</FieldLabel>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                />
              </Field>
            </FieldGroup>
            <div className="flex justify-end">
              <Button type="submit" size="sm" variant="outline" disabled={savingPassword}>
                {savingPassword && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                Perbarui kata sandi
              </Button>
            </div>
          </form>
        </section>

        {/* Cache Situs Publik */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Cache halaman publik</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Segarkan cache beranda, profil, kegiatan, blog, dan galeri agar perubahan terbaru langsung tampil.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleRevalidate}
            disabled={revalidating}
            className="shrink-0 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${revalidating ? "animate-spin" : ""}`} />
            {revalidating ? "Memperbarui..." : "Segarkan cache"}
          </Button>
        </section>
      </div>
    </DashLayout>
  )
}
