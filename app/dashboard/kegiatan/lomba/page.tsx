"use client"

import { useEffect, useState } from "react"
import DashLayout from "@/components/layout/dash-layout"
import { Button } from "@/components/ui/button"
import { Plus, Pencil, Trash2, User, CalendarDays, Clock, Trophy, Medal, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react"
import Link from "next/link"
import { getAllLombaPaginatedClient, deleteLomba } from "@/lib/supabase/queries-client"
import type { Lomba } from "@/types/kegiatan"
import { toast } from "sonner"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"

type SortKey = "nama" | "kegiatan_title" | "pic_nama" | "tanggal" | "has_pertandingan"
type SortOrder = "asc" | "desc"

function SortIcon({ active, order }: { active: boolean; order: SortOrder }) {
  if (!active) return <ArrowUpDown className="ml-1.5 size-3.5 text-muted-foreground/60" />
  return order === "asc" ? (
    <ArrowUp className="ml-1.5 size-3.5 text-primary" />
  ) : (
    <ArrowDown className="ml-1.5 size-3.5 text-primary" />
  )
}

export default function LombaPage() {
  const [data, setData] = useState<(Lomba & { kegiatan?: { title: string } })[]>([])
  const [total, setTotal] = useState(0)
  const [sortKey, setSortKey] = useState<SortKey>("nama")
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc")

  const fetchData = async () => {
    const res = await getAllLombaPaginatedClient(1, 100)
    setData(res.data as (Lomba & { kegiatan?: { title: string } })[])
    setTotal(res.total)
  }

  useEffect(() => {
    let active = true
    getAllLombaPaginatedClient(1, 100).then((res) => {
      if (!active) return
      setData(res.data as (Lomba & { kegiatan?: { title: string } })[])
      setTotal(res.total)
    })
    return () => { active = false }
  }, [])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortKey(key)
      setSortOrder("asc")
    }
  }

  const sortedData = [...data].sort((a, b) => {
    const rawValA = sortKey === "kegiatan_title" ? a.kegiatan?.title : a[sortKey as keyof Lomba]
    const rawValB = sortKey === "kegiatan_title" ? b.kegiatan?.title : b[sortKey as keyof Lomba]

    if (sortKey === "tanggal") {
      const timeA = rawValA ? new Date(rawValA as string).getTime() : 0
      const timeB = rawValB ? new Date(rawValB as string).getTime() : 0
      return sortOrder === "asc" ? timeA - timeB : timeB - timeA
    }

    const clean = (v: unknown) => (v == null ? "" : String(v).toLowerCase())
    const valA = clean(rawValA)
    const valB = clean(rawValB)

    if (valA < valB) return sortOrder === "asc" ? -1 : 1
    if (valA > valB) return sortOrder === "asc" ? 1 : -1
    return 0
  })

  const handleDelete = async (id: number) => {
    try {
      await deleteLomba(id)
      toast.success("Lomba berhasil dihapus")
      fetchData()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus lomba")
    }
  }

  const togglePertandingan = async (lomba: Lomba) => {
    const { updateLomba } = await import("@/lib/supabase/queries-client")
    try {
      await updateLomba(lomba.id, {
        kegiatan_id: lomba.kegiatan_id,
        nama: lomba.nama,
        deskripsi: lomba.deskripsi || "",
        tanggal: lomba.tanggal || "",
        jam: lomba.jam || "",
        pic_nama: lomba.pic_nama,
        pic_kontak: lomba.pic_kontak || "",
        sort_order: lomba.sort_order,
        has_pertandingan: !lomba.has_pertandingan,
      })
      toast.success(lomba.has_pertandingan ? "Mode turnamen dinonaktifkan" : "Mode turnamen diaktifkan")
      fetchData()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Gagal update")
    }
  }

  return (
    <DashLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Lomba</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {total > 0 ? `${total} lomba` : "Kelola lomba kegiatan"}
            </p>
          </div>
          <Button size="sm" asChild>
            <Link href="/dashboard/kegiatan/lomba/input"><Plus className="size-3.5 mr-1.5" />Tambah lomba</Link>
          </Button>
        </div>

        <div className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead onClick={() => handleSort("nama")} className="font-semibold text-foreground cursor-pointer select-none">
                  <span className="inline-flex items-center">Nama <SortIcon active={sortKey === "nama"} order={sortOrder} /></span>
                </TableHead>
                <TableHead onClick={() => handleSort("kegiatan_title")} className="font-semibold text-foreground cursor-pointer select-none">
                  <span className="inline-flex items-center">Kegiatan <SortIcon active={sortKey === "kegiatan_title"} order={sortOrder} /></span>
                </TableHead>
                <TableHead onClick={() => handleSort("pic_nama")} className="font-semibold text-foreground cursor-pointer select-none">
                  <span className="inline-flex items-center">PIC <SortIcon active={sortKey === "pic_nama"} order={sortOrder} /></span>
                </TableHead>
                <TableHead onClick={() => handleSort("tanggal")} className="font-semibold text-foreground cursor-pointer select-none">
                  <span className="inline-flex items-center">Jadwal <SortIcon active={sortKey === "tanggal"} order={sortOrder} /></span>
                </TableHead>
                <TableHead onClick={() => handleSort("has_pertandingan")} className="font-semibold text-foreground cursor-pointer select-none">
                  <span className="inline-flex items-center">Turnamen <SortIcon active={sortKey === "has_pertandingan"} order={sortOrder} /></span>
                </TableHead>
                <TableHead className="w-28 font-semibold text-foreground">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <Medal className="size-10 text-muted-foreground/40 mb-3" />
                      <p className="text-base font-medium text-muted-foreground">Belum ada lomba</p>
                      <p className="text-sm text-muted-foreground/60 mt-1 mb-4">Tambah lomba untuk kegiatan</p>
                      <Button asChild variant="outline" size="sm">
                        <Link href="/dashboard/kegiatan/lomba/input"><Plus className="size-4 mr-1.5" />Tambah Lomba</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                sortedData.map((l) => (
                  <TableRow key={l.id} className="group">
                    <TableCell className="font-medium">{l.nama}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{l.kegiatan?.title || <span className="italic text-muted-foreground/50">—</span>}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-sm bg-muted/50 px-2.5 py-1 rounded-full">
                        <User className="size-3 text-muted-foreground" />
                        {l.pic_nama}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {l.tanggal && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays className="size-3" />
                            {new Date(l.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                          </span>
                        )}
                        {l.jam && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" />
                            {l.jam.slice(0, 5)}
                          </span>
                        )}
                        {!l.tanggal && !l.jam && <span className="italic text-muted-foreground/50">—</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      {l.has_pertandingan ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200/50 px-2.5 py-1 rounded-full">
                          <Trophy className="size-3" />
                          Aktif
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground/60 italic">Nonaktif</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" onClick={() => togglePertandingan(l)} title="Toggle turnamen" className="hover:bg-accent">
                          <Trophy className={`size-3.5 ${l.has_pertandingan ? 'text-amber-600' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button variant="ghost" size="icon" asChild className="hover:bg-accent">
                          <Link href={`/dashboard/kegiatan/lomba/input?id=${l.id}`}><Pencil className="size-3.5" /></Link>
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(l.id)} className="hover:bg-red-50 hover:text-red-600">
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
      </div>
    </DashLayout>
  )
}
