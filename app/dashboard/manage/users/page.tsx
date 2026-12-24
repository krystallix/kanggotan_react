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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { useAuth, type KanggotanRole } from "@/context/AuthProvider"
import { toast } from "sonner"
import { Loader2, Plus, ShieldAlert, ShieldCheck, Trash2, Users } from "lucide-react"

const ROLE_OPTIONS: { value: KanggotanRole; label: string }[] = [
  { value: "superadmin", label: "Superadmin" },
  { value: "admin", label: "Admin" },
  { value: "panitia_kegiatan", label: "Panitia Kegiatan" },
  { value: "panitia_haul", label: "Panitia Haul" },
  { value: "editor", label: "Editor Konten" },
]

type ProjectUser = {
  id: string
  email: string
  full_name: string
  role: KanggotanRole
  is_active: boolean
  created_at: string
}

export default function ManageUsersPage() {
  const { user, isSuperAdmin, isLoading: authLoading } = useAuth()

  const [users, setUsers] = useState<ProjectUser[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const [email, setEmail] = useState("")
  const [fullName, setFullName] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState<KanggotanRole>("admin")

  const fetchUsers = async () => {
    const res = await fetch("/api/admin/users")
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || "Gagal memuat daftar user")
    setUsers(json.users || [])
  }

  useEffect(() => {
    if (authLoading || !isSuperAdmin) return
    let active = true
    fetch("/api/admin/users")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return
        if (!ok) throw new Error(json.error || "Gagal memuat user")
        setUsers(json.users || [])
      })
      .catch((err) => {
        if (active) toast.error(err instanceof Error ? err.message : "Gagal memuat user")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authLoading, isSuperAdmin])

  const handleCreate = async () => {
    if (!email.trim() || !email.includes("@")) {
      toast.error("Email wajib valid")
      return
    }
    setSaving(true)
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
          role,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal menambah user")
      toast.success(
        json.linkedExisting
          ? "Akun existing berhasil diberi akses ke RISMA Kanggotan"
          : "Akun pengurus baru berhasil dibuat"
      )
      setOpen(false)
      setEmail("")
      setFullName("")
      setPassword("")
      setRole("admin")
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambah user")
    } finally {
      setSaving(false)
    }
  }

  const handleRoleChange = async (id: string, nextRole: KanggotanRole) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, role: nextRole }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal mengubah role")
      toast.success("Role user diperbarui")
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah role")
    }
  }

  const handleToggleActive = async (u: ProjectUser) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: u.id, is_active: !u.is_active }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal mengubah status")
      toast.success(u.is_active ? "Akses dinonaktifkan" : "Akses diaktifkan kembali")
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengubah status")
    }
  }

  const handleDelete = async (u: ProjectUser) => {
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, {
        method: "DELETE",
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Gagal mencabut akses")
      toast.success(`Akses ${u.email} dicabut dari RISMA Kanggotan`)
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mencabut akses")
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Manajemen user
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Kelola akses &amp; role khusus project RISMA Kanggotan (terpisah dari project Supabase lain).
            </p>
          </div>
          {isSuperAdmin && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="mr-1.5 size-3.5" />
              Tambah user
            </Button>
          )}
        </div>

        {!authLoading && !isSuperAdmin ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-14 text-center">
            <ShieldAlert className="mb-3 size-8 text-muted-foreground/50" />
            <p className="text-sm font-semibold text-foreground">Akses terbatas</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Halaman ini hanya dapat diakses oleh akun dengan role <strong>superadmin</strong> di tabel <code className="font-mono">db_kanggotan2.user_roles</code>.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                  <TableHead className="h-9 text-xs font-semibold">User</TableHead>
                  <TableHead className="h-9 text-xs font-semibold">Role</TableHead>
                  <TableHead className="h-9 text-xs font-semibold">Status</TableHead>
                  <TableHead className="h-9 w-16 text-right text-xs font-semibold">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                      Memuat daftar user...
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <div className="flex flex-col items-center justify-center py-10 text-center">
                        <Users className="mb-2 size-7 text-muted-foreground/40" />
                        <p className="text-sm font-medium text-foreground">Belum ada user</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === user?.id
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="py-2.5">
                          <p className="text-sm font-medium text-foreground">
                            {u.full_name || "Pengurus"}
                            {isSelf && (
                              <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                                Anda
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </TableCell>
                        <TableCell className="py-2.5">
                          <Select
                            value={u.role}
                            onValueChange={(val) =>
                              handleRoleChange(u.id, val as KanggotanRole)
                            }
                            disabled={isSelf}
                          >
                            <SelectTrigger className="h-7 w-40 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ROLE_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="py-2.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u)}
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity disabled:opacity-60 ${
                              u.is_active
                                ? "bg-primary/10 text-primary"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {u.is_active ? "Aktif" : "Nonaktif"}
                          </button>
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          {!isSelf && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(u)}
                              title="Cabut akses dari RISMA Kanggotan"
                              aria-label={`Cabut akses ${u.email}`}
                              className="size-7 hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-primary" />
                Tambah akses pengurus
              </DialogTitle>
              <DialogDescription className="text-xs">
                Jika email sudah ada di Supabase Auth, akun akan langsung ditautkan tanpa membuat akun baru (kata sandi boleh dikosongkan).
              </DialogDescription>
            </DialogHeader>
            <FieldGroup className="gap-3 py-1">
              <Field>
                <FieldLabel className="text-xs">Nama lengkap</FieldLabel>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="mis. Andi Dwi"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Email</FieldLabel>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pengurus@kanggotan.site"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">
                  Kata sandi awal (wajib min. 8 karakter untuk akun baru)
                </FieldLabel>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kosongkan jika email sudah terdaftar"
                />
              </Field>
              <Field>
                <FieldLabel className="text-xs">Role</FieldLabel>
                <Select
                  value={role}
                  onValueChange={(val) => setRole(val as KanggotanRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>
                Batal
              </Button>
              <Button size="sm" onClick={handleCreate} disabled={saving}>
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
