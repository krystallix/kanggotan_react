"use client"

import { useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { createClient } from "@/lib/supabase/client"
import { useAuth } from "@/context/AuthProvider"
import { toast } from "sonner"
import { KeyRound, Loader2, RefreshCw, Save, Shield } from "lucide-react"

export default function ManageSettingsPage() {
  const { user, role: projectRole, fullName: projectName } = useAuth()
  const role = projectRole || "belum terdaftar"

  const [fullName, setFullName] = useState(projectName || "")
  const [savingProfile, setSavingProfile] = useState(false)

  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)

  const [revalidating, setRevalidating] = useState(false)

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
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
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
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="border-b border-border pb-4">
          <h1 className="text-xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="text-xs text-muted-foreground">
            Pengaturan akun pengurus, keamanan kata sandi, dan pembaruan cache situs publik.
          </p>
        </div>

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
