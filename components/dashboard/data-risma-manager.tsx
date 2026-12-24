"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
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
  getAllDataRismaClient,
  insertDataRisma,
  updateDataRisma,
} from "@/lib/supabase/queries-client"
import {
  DATA_RISMA_ROLE_LABELS,
  DATA_RISMA_TABS,
  DATA_RISMA_TAB_MAP,
  normalizeDataRismaRoles,
  type DataRisma,
  type DataRismaFormValues,
  type DataRismaRole,
  type DataRismaTab,
} from "@/types/data-risma"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react"

type SortField = "nama" | "rt" | "roles" | "jabatan"
type SortDir = "asc" | "desc"

function parseTab(raw: string | null): DataRismaTab {
  if (raw === "pengurus" || raw === "pra" || raw === "risma") return raw
  return "risma"
}

function getDefaultRolesForTab(tab: DataRismaTab): DataRismaRole[] {
  if (tab === "pra") return ["pra"]
  if (tab === "pengurus") return ["risma", "pengurus"]
  return ["risma"]
}

const ROLE_BADGE_STYLE: Record<DataRismaRole, string> = {
  risma: "border-border bg-secondary text-foreground",
  pengurus: "border-primary/25 bg-primary/10 text-primary",
  pra: "border-amber-200 bg-amber-50 text-amber-800",
}

export default function DataRismaManager() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const activeTab = parseTab(searchParams.get("tab"))
  const meta = DATA_RISMA_TAB_MAP[activeTab]

  const [allItems, setAllItems] = useState<DataRisma[]>([])
  const [loading, setLoading] = useState(true)
  const [dbError, setDbError] = useState(false)

  const [search, setSearch] = useState("")
  const [rtFilter, setRtFilter] = useState("all")
  const [sortField, setSortField] = useState<SortField>("nama")
  const [sortDir, setSortDir] = useState<SortDir>("asc")

  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editItem, setEditItem] = useState<DataRisma | null>(null)
  const [form, setForm] = useState<DataRismaFormValues>({
    nama: "",
    rt: "",
    roles: ["risma"],
    jabatan: "",
  })

  const [deleteTarget, setDeleteTarget] = useState<DataRisma | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const data = await getAllDataRismaClient()
      setAllItems(data)
      setDbError(false)
    } catch {
      setDbError(true)
    }
  }, [])

  useEffect(() => {
    let active = true
    getAllDataRismaClient()
      .then((data) => {
        if (!active) return
        setAllItems(data)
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

  const tabCounts = useMemo(
    () => ({
      risma: allItems.filter((i) => i.roles?.includes("risma")).length,
      pengurus: allItems.filter((i) => i.roles?.includes("pengurus")).length,
      pra: allItems.filter((i) => i.roles?.includes("pra")).length,
    }),
    [allItems]
  )

  const tabList = useMemo(
    () => allItems.filter((i) => i.roles?.includes(activeTab)),
    [allItems, activeTab]
  )

  const rtOptions = useMemo(() => {
    const unique = Array.from(
      new Set(tabList.map((item) => item.rt.trim()).filter(Boolean))
    )
    return unique.sort((a, b) => a.localeCompare(b, "id", { numeric: true }))
  }, [tabList])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = tabList.filter((item) => {
      if (rtFilter !== "all" && item.rt.trim() !== rtFilter) return false
      if (!q) return true
      const rolesText = (item.roles || [])
        .map((r) => DATA_RISMA_ROLE_LABELS[r] || r)
        .join(" ")
        .toLowerCase()
      return (
        item.nama.toLowerCase().includes(q) ||
        item.rt.toLowerCase().includes(q) ||
        item.jabatan.toLowerCase().includes(q) ||
        rolesText.includes(q)
      )
    })

    const dir = sortDir === "asc" ? 1 : -1
    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === "nama") {
        cmp = a.nama.localeCompare(b.nama, "id", { sensitivity: "base" })
      } else if (sortField === "rt") {
        const aRt = a.rt.trim()
        const bRt = b.rt.trim()
        if (!aRt && bRt) return 1
        if (aRt && !bRt) return -1
        cmp = aRt.localeCompare(bRt, "id", { numeric: true, sensitivity: "base" })
      } else if (sortField === "roles") {
        const aScore = a.roles?.includes("pengurus")
          ? 2
          : a.roles?.includes("risma")
            ? 1
            : 0
        const bScore = b.roles?.includes("pengurus")
          ? 2
          : b.roles?.includes("risma")
            ? 1
            : 0
        cmp = bScore - aScore
      } else if (sortField === "jabatan") {
        const aJab = a.jabatan.trim()
        const bJab = b.jabatan.trim()
        if (!aJab && bJab) return 1
        if (aJab && !bJab) return -1
        cmp = aJab.localeCompare(bJab, "id", { sensitivity: "base" })
      }

      if (cmp !== 0) return cmp * dir
      return a.nama.localeCompare(b.nama, "id", { sensitivity: "base" })
    })
  }, [tabList, search, rtFilter, sortField, sortDir])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      setSortDir("asc")
    }
  }

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="size-3 text-muted-foreground/50" />
    }
    return sortDir === "asc" ? (
      <ArrowUp className="size-3 text-primary" />
    ) : (
      <ArrowDown className="size-3 text-primary" />
    )
  }

  const handleTabChange = (nextTab: DataRismaTab) => {
    setRtFilter("all")
    const params = new URLSearchParams(searchParams.toString())
    if (nextTab === "risma") {
      params.delete("tab")
    } else {
      params.set("tab", nextTab)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  const handleToggleRole = (role: DataRismaRole) => {
    setForm((prev) => {
      if (role === "pra") {
        return { ...prev, roles: ["pra"] }
      }
      if (role === "pengurus") {
        const hasPengurus = prev.roles.includes("pengurus")
        return {
          ...prev,
          roles: hasPengurus ? ["risma"] : ["risma", "pengurus"],
        }
      }
      // role === "risma"
      if (prev.roles.includes("pra")) {
        return { ...prev, roles: ["risma"] }
      }
      return { ...prev, roles: normalizeDataRismaRoles(prev.roles) }
    })
  }

  const openAdd = () => {
    setEditItem(null)
    setForm({
      nama: "",
      rt: "",
      roles: getDefaultRolesForTab(activeTab),
      jabatan: "",
    })
    setOpen(true)
  }

  const openEdit = (item: DataRisma) => {
    setEditItem(item)
    setForm({
      nama: item.nama,
      rt: item.rt || "",
      roles: normalizeDataRismaRoles(item.roles || ["risma"]),
      jabatan: item.jabatan || "",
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
      const payload: DataRismaFormValues = {
        ...form,
        roles: normalizeDataRismaRoles(form.roles),
      }
      if (editItem) {
        await updateDataRisma(editItem.id, payload)
        toast.success(`Data ${payload.nama.trim()} diperbarui`)
      } else {
        await insertDataRisma(payload)
        toast.success(`Data ${payload.nama.trim()} berhasil ditambahkan`)
      }
      setOpen(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan data")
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
      toast.error(err instanceof Error ? err.message : "Gagal menghapus data")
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
        { value: "Roles", fontWeight: "bold" as const },
        { value: "Jabatan", fontWeight: "bold" as const },
      ]
      const bodyRows = filteredList.map((item, idx) => [
        { type: Number, value: idx + 1 },
        { type: String, value: item.nama },
        { type: String, value: item.rt || "-" },
        {
          type: String,
          value: (item.roles || [])
            .map((r) => DATA_RISMA_ROLE_LABELS[r] || r)
            .join(", "),
        },
        { type: String, value: item.jabatan || "-" },
      ])

      await writeXlsxFile([headerRow, ...bodyRows], {
        columns: [
          { width: 6 },
          { width: 26 },
          { width: 12 },
          { width: 20 },
          { width: 24 },
        ],
        sheet: meta.title,
      }).toFile(`Data_${meta.label}.xlsx`)
      toast.success(`Berhasil mengunduh Data_${meta.label}.xlsx`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengexport Excel")
    } finally {
      setExporting(false)
    }
  }

  const jabatanPlaceholder = form.roles.includes("pra")
    ? DATA_RISMA_TAB_MAP.pra.jabatanPlaceholder
    : form.roles.includes("pengurus")
      ? DATA_RISMA_TAB_MAP.pengurus.jabatanPlaceholder
      : DATA_RISMA_TAB_MAP.risma.jabatanPlaceholder

  return (
    <DashLayout>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Data RISMA
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Pendataan anggota RISMA, Pengurus, dan PRA berdasarkan Nama, RT, Roles, dan Jabatan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {tabList.length > 0 && (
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
                Export {meta.label}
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
              <p className="font-semibold">
                Tabel data_risma belum siap atau belum di-upgrade
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Jalankan skrip SQL di{" "}
                <code className="font-mono">sql-data-risma.sql</code> melalui
                Supabase SQL Editor terlebih dahulu.
              </p>
            </div>
          </div>
        )}

        {/* Tabs + Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Kategori Data RISMA"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary/50 p-1"
          >
            {DATA_RISMA_TABS.map((tab) => {
              const isSelected = activeTab === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabChange(tab.value)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                    isSelected
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${
                      isSelected
                        ? "bg-primary/10 text-primary"
                        : "bg-background/70 text-muted-foreground"
                    }`}
                  >
                    {tabCounts[tab.value]}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari nama, RT, jabatan...`}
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
              <SelectTrigger className="h-9 w-[140px] bg-card text-sm">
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
          </div>
        </div>

        {/* Active Tab Subtitle / Filter Info */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{meta.description}</span>
          {(search || rtFilter !== "all") && (
            <span className="tabular-nums">
              Menampilkan {filteredList.length} dari {tabList.length} data
            </span>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="h-9 w-12 text-xs font-semibold text-foreground">
                  No
                </TableHead>
                <TableHead
                  aria-sort={
                    sortField === "nama"
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className="h-9 text-xs font-semibold text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => handleSort("nama")}
                    className="inline-flex items-center gap-1 transition-colors hover:text-primary"
                  >
                    <span>Nama</span>
                    {renderSortIcon("nama")}
                  </button>
                </TableHead>
                <TableHead
                  aria-sort={
                    sortField === "rt"
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className="h-9 w-28 text-xs font-semibold text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => handleSort("rt")}
                    className="inline-flex items-center gap-1 transition-colors hover:text-primary"
                  >
                    <span>RT</span>
                    {renderSortIcon("rt")}
                  </button>
                </TableHead>
                <TableHead
                  aria-sort={
                    sortField === "roles"
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className="h-9 w-48 text-xs font-semibold text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => handleSort("roles")}
                    className="inline-flex items-center gap-1 transition-colors hover:text-primary"
                  >
                    <span>Roles</span>
                    {renderSortIcon("roles")}
                  </button>
                </TableHead>
                <TableHead
                  aria-sort={
                    sortField === "jabatan"
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className="h-9 text-xs font-semibold text-foreground"
                >
                  <button
                    type="button"
                    onClick={() => handleSort("jabatan")}
                    className="inline-flex items-center gap-1 transition-colors hover:text-primary"
                  >
                    <span>Jabatan</span>
                    {renderSortIcon("jabatan")}
                  </button>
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
                    colSpan={6}
                    className="py-12 text-center text-sm text-muted-foreground"
                  >
                    Memuat data {meta.label}...
                  </TableCell>
                </TableRow>
              ) : filteredList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Users className="mb-3 size-10 text-muted-foreground/40" />
                      <p className="text-base font-semibold text-foreground">
                        {tabList.length === 0
                          ? meta.emptyText
                          : "Data tidak ditemukan"}
                      </p>
                      <p className="mt-1 mb-4 text-sm text-muted-foreground">
                        {tabList.length === 0
                          ? meta.description
                          : "Coba ubah kata kunci pencarian atau filter RT."}
                      </p>
                      {tabList.length === 0 ? (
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
                    <TableCell className="text-sm text-muted-foreground tabular-nums">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="text-sm font-semibold text-foreground">
                      {item.nama}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground tabular-nums">
                      {item.rt || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(item.roles || []).map((r) => (
                          <span
                            key={r}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${ROLE_BADGE_STYLE[r] ?? "border-border bg-secondary text-foreground"}`}
                          >
                            {r === "pengurus" && (
                              <ShieldCheck className="size-3" />
                            )}
                            {DATA_RISMA_ROLE_LABELS[r] || r}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-foreground">
                      {item.jabatan ? (
                        item.jabatan
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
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
                {editItem ? "Edit data anggota" : `Tambah data ${meta.label}`}
              </DialogTitle>
            </DialogHeader>
            <FieldGroup className="gap-4 py-2">
              <div className="grid grid-cols-3 gap-3">
                <Field className="col-span-2">
                  <FieldLabel>Nama</FieldLabel>
                  <Input
                    value={form.nama}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, nama: e.target.value }))
                    }
                    placeholder="Nama lengkap"
                  />
                </Field>
                <Field>
                  <FieldLabel>RT</FieldLabel>
                  <Input
                    value={form.rt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, rt: e.target.value }))
                    }
                    placeholder="RT 01"
                  />
                </Field>
              </div>

              <Field>
                <FieldLabel>Roles</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {(["risma", "pengurus", "pra"] as DataRismaRole[]).map(
                    (role) => {
                      const active = form.roles.includes(role)
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => handleToggleRole(role)}
                          aria-pressed={active}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                          }`}
                        >
                          <span
                            className={`flex size-3.5 items-center justify-center rounded-sm border ${
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-muted-foreground/40"
                            }`}
                          >
                            {active && <Check className="size-2.5" />}
                          </span>
                          <span>{DATA_RISMA_ROLE_LABELS[role]}</span>
                        </button>
                      )
                    }
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pengurus otomatis memiliki role RISMA. PRA terpisah dari RISMA.
                </p>
              </Field>

              <Field>
                <FieldLabel>
                  Jabatan{" "}
                  <span className="font-normal text-muted-foreground">
                    (opsional)
                  </span>
                </FieldLabel>
                <Input
                  value={form.jabatan}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, jabatan: e.target.value }))
                  }
                  placeholder={jabatanPlaceholder}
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
              <DialogTitle>Hapus data anggota?</DialogTitle>
              <DialogDescription>
                Data{" "}
                <span className="font-semibold text-foreground">
                  {deleteTarget?.nama}
                </span>{" "}
                akan dihapus permanen dari Data RISMA.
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
