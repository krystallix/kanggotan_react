"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  deleteRamadhanPiket,
  insertRamadhanPiket,
  updateRamadhanPiket,
} from "@/lib/supabase/queries-client"
import {
  collectSortedPiketPeople,
  DEFAULT_PIKET_NB,
  exportRamadhanPiketPdf,
  STABILO_COLORS,
  type StabiloColorKey,
} from "@/lib/ramadhan/export-piket-pdf"
import type { DataRisma } from "@/types/data-risma"
import {
  getPiketBgClass,
  parsePiketCellStyle,
  serializePiketCellStyle,
  type PiketCellBg,
  type PiketCellStyle,
  type RamadhanPiket,
} from "@/types/ramadhan"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Bold,
  Check,
  FileDown,
  GripVertical,
  Italic,
  Loader2,
  Plus,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react"

export const RAMADHAN_DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const

export type RamadhanDay = (typeof RAMADHAN_DAYS)[number]

const DEFAULT_ROW_COUNT = 20

type Coord = { col: number; row: number } // col: 0..6, row: 1..rowCount
type CellKey = `${RamadhanDay}::${number}`

type CellPatch = {
  col: number
  row: number
  beforeVal: string
  beforeStyle: PiketCellStyle
  afterVal: string
  afterStyle: PiketCellStyle
}

type HistoryEntry = CellPatch[]

const MAX_HISTORY = 50

function makeKey(col: number, row: number): CellKey {
  return `${RAMADHAN_DAYS[col]}::${row}`
}

function formatRtShort(rt: string): string {
  const digits = rt.replace(/\D/g, "")
  if (digits) return `RT ${Number(digits)}`
  const trimmed = rt.trim()
  if (!trimmed) return ""
  return /^rt\b/i.test(trimmed) ? trimmed : `RT ${trimmed}`
}

function formatMemberSuggestion(member: DataRisma): string {
  const rtLabel = formatRtShort(member.rt)
  return rtLabel ? `${member.nama} ${rtLabel}` : member.nama
}

const BG_PRESETS: Array<{ key: PiketCellBg; label: string; dotClass: string }> = [
  { key: "none", label: "Tanpa warna", dotClass: "bg-background border-border" },
  { key: "emerald", label: "Hijau", dotClass: "bg-emerald-400 border-emerald-500" },
  { key: "amber", label: "Kuning", dotClass: "bg-amber-400 border-amber-500" },
  { key: "sky", label: "Biru", dotClass: "bg-sky-400 border-sky-500" },
  { key: "rose", label: "Merah muda", dotClass: "bg-rose-400 border-rose-500" },
]

interface RamadhanPiketGridProps {
  hijriYear: number
  piketList: RamadhanPiket[]
  rismaMembers: DataRisma[]
  ensureEdisiExists: () => Promise<void>
  onPiketListChange: React.Dispatch<React.SetStateAction<RamadhanPiket[]>>
}

export default function RamadhanPiketGrid({
  hijriYear,
  piketList,
  rismaMembers,
  ensureEdisiExists,
  onPiketListChange,
}: RamadhanPiketGridProps) {
  const maxSavedRow = useMemo(() => {
    let max = 0
    for (const item of piketList) {
      if (item.sort_order > max) max = item.sort_order
    }
    return max
  }, [piketList])

  const [extraRows, setExtraRows] = useState(0)
  const rowCount = Math.max(DEFAULT_ROW_COUNT, maxSavedRow) + extraRows

  const cellMap = useMemo(() => {
    const map = new Map<CellKey, RamadhanPiket>()
    for (const item of piketList) {
      const dayMatch = RAMADHAN_DAYS.find(
        (d) => d.toLowerCase() === item.jenis_piket.trim().toLowerCase()
      )
      if (dayMatch && item.sort_order >= 1) {
        map.set(`${dayMatch}::${item.sort_order}`, item)
      }
    }
    return map
  }, [piketList])

  // Selection & Block Selection state
  const [anchor, setAnchor] = useState<Coord>({ col: 0, row: 1 })
  const [focusCell, setFocusCell] = useState<Coord>({ col: 0, row: 1 })
  const [isSelecting, setIsSelecting] = useState(false)

  // Drag-Move state
  const [isDraggingMove, setIsDraggingMove] = useState(false)
  const [dropTarget, setDropTarget] = useState<Coord | null>(null)

  // Inline Editing state
  const [editingCoord, setEditingCoord] = useState<Coord | null>(null)
  const [draftValue, setDraftValue] = useState("")
  const [hasTyped, setHasTyped] = useState(false)
  const [highlightIdx, setHighlightIdx] = useState(-1)

  // Saving indicator
  const [savingKeys, setSavingKeys] = useState<Set<CellKey>>(() => new Set())
  const [justSaved, setJustSaved] = useState(false)

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([])
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([])

  // Export PDF Modal state
  const [pdfModalOpen, setPdfModalOpen] = useState(false)
  const [pdfSparePages, setPdfSparePages] = useState<number>(3)
  const [pdfOrientation, setPdfOrientation] = useState<"landscape" | "portrait">(
    "landscape"
  )
  const [pdfStabilo, setPdfStabilo] = useState<StabiloColorKey>("yellow")
  const [pdfNb, setPdfNb] = useState<string>(DEFAULT_PIKET_NB)
  const [exportingPdf, setExportingPdf] = useState(false)

  const pdfPeoplePreview = useMemo(
    () => collectSortedPiketPeople(piketList),
    [piketList]
  )

  const pdfRtSummary = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of pdfPeoplePreview) {
      counts.set(p.rtLabel, (counts.get(p.rtLabel) ?? 0) + 1)
    }
    return Array.from(counts.entries())
  }, [pdfPeoplePreview])

  const totalPdfPages = pdfPeoplePreview.length + Math.max(0, pdfSparePages)

  const handleGeneratePdf = async () => {
    if (totalPdfPages === 0) {
      toast.error("Belum ada nama di tabel dan halaman spare = 0.")
      return
    }
    setExportingPdf(true)
    try {
      const res = await exportRamadhanPiketPdf({
        hijriYear,
        piketList,
        totalRows: Math.max(1, maxSavedRow),
        sparePages: pdfSparePages,
        orientation: pdfOrientation,
        stabiloColor: pdfStabilo,
        nbText: pdfNb,
      })
      toast.success(
        `Berhasil generate ${res.pageCount} halaman PDF (${res.filename})`
      )
      setPdfModalOpen(false)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal meng-export PDF"
      )
    } finally {
      setExportingPdf(false)
    }
  }

  const pushHistory = useCallback((patches: CellPatch[]) => {
    if (patches.length === 0) return
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), patches])
    setRedoStack([])
  }, [])

  const gridRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const skipBlurForKeyRef = useRef<CellKey | null>(null)

  const selectionBounds = useMemo(() => {
    return {
      minCol: Math.min(anchor.col, focusCell.col),
      maxCol: Math.max(anchor.col, focusCell.col),
      minRow: Math.min(anchor.row, focusCell.row),
      maxRow: Math.max(anchor.row, focusCell.row),
    }
  }, [anchor, focusCell])

  const selectedCoords = useMemo(() => {
    const coords: Coord[] = []
    for (let r = selectionBounds.minRow; r <= selectionBounds.maxRow; r++) {
      for (let c = selectionBounds.minCol; c <= selectionBounds.maxCol; c++) {
        coords.push({ col: c, row: r })
      }
    }
    return coords
  }, [selectionBounds])

  const isInSelection = useCallback(
    (col: number, row: number) =>
      col >= selectionBounds.minCol &&
      col <= selectionBounds.maxCol &&
      row >= selectionBounds.minRow &&
      row <= selectionBounds.maxRow,
    [selectionBounds]
  )

  const isInDropPreview = useCallback(
    (col: number, row: number) => {
      if (!isDraggingMove || !dropTarget) return false
      const width = selectionBounds.maxCol - selectionBounds.minCol
      const height = selectionBounds.maxRow - selectionBounds.minRow
      return (
        col >= dropTarget.col &&
        col <= dropTarget.col + width &&
        row >= dropTarget.row &&
        row <= dropTarget.row + height
      )
    },
    [isDraggingMove, dropTarget, selectionBounds]
  )

  // Focus input when entering edit mode
  useEffect(() => {
    if (editingCoord && inputRef.current) {
      inputRef.current.focus()
      if (!hasTyped) {
        inputRef.current.select()
      }
    }
  }, [editingCoord, hasTyped])

  // Global mouseup to finish block selection
  useEffect(() => {
    if (!isSelecting) return
    const onUp = () => setIsSelecting(false)
    window.addEventListener("mouseup", onUp)
    return () => window.removeEventListener("mouseup", onUp)
  }, [isSelecting])

  // Suggestion hanya muncul saat mengetik, hanya search nama, tampil "Nama RT X"
  const suggestions = useMemo(() => {
    if (!editingCoord || !hasTyped) return []
    const q = draftValue.trim().toLowerCase()
    if (!q) return []
    return rismaMembers
      .filter((m) => m.nama.toLowerCase().includes(q))
      .slice(0, 8)
      .map((m) => ({
        id: m.id,
        label: formatMemberSuggestion(m),
      }))
  }, [editingCoord, hasTyped, draftValue, rismaMembers])

  const markSaved = useCallback(() => {
    setJustSaved(true)
    setTimeout(() => setJustSaved(false), 1800)
  }, [])

  const saveCellToDb = useCallback(
    async (
      col: number,
      row: number,
      nextValue: string,
      nextStyle: PiketCellStyle
    ) => {
      const day = RAMADHAN_DAYS[col]
      const key = makeKey(col, row)
      const existing = cellMap.get(key)
      const trimmedVal = nextValue.trim()
      const serializedStyle = serializePiketCellStyle(nextStyle)

      setSavingKeys((prev) => {
        const next = new Set(prev)
        next.add(key)
        return next
      })

      try {
        if (!trimmedVal && !serializedStyle) {
          if (existing) {
            await deleteRamadhanPiket(existing.id)
            onPiketListChange((prev) => prev.filter((p) => p.id !== existing.id))
          }
        } else if (existing) {
          const updated = await updateRamadhanPiket(existing.id, {
            hari_ke: existing.hari_ke,
            tanggal: existing.tanggal,
            jenis_piket: day,
            petugas: trimmedVal,
            koordinator: existing.koordinator,
            kontak: existing.kontak,
            waktu: existing.waktu,
            catatan: serializedStyle,
            sort_order: row,
          })
          onPiketListChange((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          )
        } else {
          await ensureEdisiExists()
          const inserted = await insertRamadhanPiket({
            hijri_year: hijriYear,
            jenis_piket: day,
            petugas: trimmedVal,
            catatan: serializedStyle,
            sort_order: row,
          })
          onPiketListChange((prev) => [...prev, inserted])
        }
        markSaved()
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Gagal menyimpan sel piket"
        )
      } finally {
        setSavingKeys((prev) => {
          const next = new Set(prev)
          next.delete(key)
          return next
        })
      }
    },
    [cellMap, ensureEdisiExists, hijriYear, markSaved, onPiketListChange]
  )

  const openEditAt = useCallback(
    (coord: Coord, initialChar?: string) => {
      const existing = cellMap.get(makeKey(coord.col, coord.row))
      setAnchor(coord)
      setFocusCell(coord)
      setEditingCoord(coord)
      if (initialChar !== undefined) {
        setDraftValue(initialChar)
        setHasTyped(true)
      } else {
        setDraftValue(existing?.petugas || "")
        setHasTyped(false)
      }
      setHighlightIdx(-1)
    },
    [cellMap]
  )

  const commitEdit = useCallback(
    (
      coord: Coord,
      rawValue: string,
      nextFocus?: Coord | null,
      enterEditOnNext = false
    ) => {
      const key = makeKey(coord.col, coord.row)
      const existing = cellMap.get(key)
      const existingStyle = parsePiketCellStyle(existing?.catatan)
      const prevVal = (existing?.petugas || "").trim()
      const nextVal = rawValue.trim()

      setEditingCoord(null)
      setHasTyped(false)
      setHighlightIdx(-1)

      if (nextFocus) {
        setAnchor(nextFocus)
        setFocusCell(nextFocus)
        if (enterEditOnNext) {
          const nextExisting = cellMap.get(makeKey(nextFocus.col, nextFocus.row))
          setEditingCoord(nextFocus)
          setDraftValue(nextExisting?.petugas || "")
          setHasTyped(false)
        } else {
          gridRef.current?.focus()
        }
      } else {
        gridRef.current?.focus()
      }

      if (nextVal !== prevVal) {
        pushHistory([
          {
            col: coord.col,
            row: coord.row,
            beforeVal: prevVal,
            beforeStyle: existingStyle,
            afterVal: nextVal,
            afterStyle: existingStyle,
          },
        ])
        void saveCellToDb(coord.col, coord.row, nextVal, existingStyle)
      }
    },
    [cellMap, pushHistory, saveCellToDb]
  )

  const getNextCoord = useCallback(
    (coord: Coord, dCol: number, dRow: number, wrap = false): Coord | null => {
      let c = coord.col + dCol
      let r = coord.row + dRow
      if (wrap) {
        if (c >= RAMADHAN_DAYS.length) {
          c = 0
          r += 1
        } else if (c < 0) {
          c = RAMADHAN_DAYS.length - 1
          r -= 1
        }
      }
      if (c < 0 || c >= RAMADHAN_DAYS.length || r < 1 || r > rowCount) {
        return null
      }
      return { col: c, row: r }
    },
    [rowCount]
  )

  // Active cell style (for toolbar active states)
  const activeCell = cellMap.get(makeKey(anchor.col, anchor.row))
  const activeStyle = useMemo(
    () => parsePiketCellStyle(activeCell?.catatan),
    [activeCell]
  )

  const applyStyleToSelection = useCallback(
    async (updater: (prev: PiketCellStyle) => PiketCellStyle) => {
      const patches: CellPatch[] = []
      const tasks: Promise<void>[] = []

      for (const coord of selectedCoords) {
        const existing = cellMap.get(makeKey(coord.col, coord.row))
        const val = (existing?.petugas || "").trim()
        const prevStyle = parsePiketCellStyle(existing?.catatan)
        const nextStyle = updater(prevStyle)
        if (
          serializePiketCellStyle(prevStyle) ===
          serializePiketCellStyle(nextStyle)
        ) {
          continue
        }
        patches.push({
          col: coord.col,
          row: coord.row,
          beforeVal: val,
          beforeStyle: prevStyle,
          afterVal: val,
          afterStyle: nextStyle,
        })
        tasks.push(saveCellToDb(coord.col, coord.row, val, nextStyle))
      }

      if (patches.length > 0) {
        pushHistory(patches)
        await Promise.all(tasks)
      }
    },
    [cellMap, pushHistory, saveCellToDb, selectedCoords]
  )

  const clearSelection = useCallback(async () => {
    const patches: CellPatch[] = []
    const tasks: Promise<void>[] = []

    for (const coord of selectedCoords) {
      const existing = cellMap.get(makeKey(coord.col, coord.row))
      if (!existing) continue
      const prevVal = (existing.petugas || "").trim()
      const prevStyle = parsePiketCellStyle(existing.catatan)
      if (!prevVal && !serializePiketCellStyle(prevStyle)) continue

      patches.push({
        col: coord.col,
        row: coord.row,
        beforeVal: prevVal,
        beforeStyle: prevStyle,
        afterVal: "",
        afterStyle: {},
      })
      tasks.push(saveCellToDb(coord.col, coord.row, "", {}))
    }

    if (patches.length > 0) {
      pushHistory(patches)
      await Promise.all(tasks)
    }
  }, [cellMap, pushHistory, saveCellToDb, selectedCoords])

  // Drag-Move execution: memindahkan seluruh blok terpilih ke posisi target
  const executeDragMove = useCallback(
    async (targetTopLeft: Coord) => {
      const dCol = targetTopLeft.col - selectionBounds.minCol
      const dRow = targetTopLeft.row - selectionBounds.minRow
      if (dCol === 0 && dRow === 0) return

      const maxTargetCol = selectionBounds.maxCol + dCol
      const maxTargetRow = selectionBounds.maxRow + dRow
      if (
        targetTopLeft.col < 0 ||
        maxTargetCol >= RAMADHAN_DAYS.length ||
        targetTopLeft.row < 1 ||
        maxTargetRow > rowCount
      ) {
        toast.error("Area tujuan melebihi batas tabel.")
        return
      }

      // Snapshot isi & style dari blok sumber sebelum ditulis ulang
      const snapshot = selectedCoords.map((src) => {
        const existing = cellMap.get(makeKey(src.col, src.row))
        return {
          src,
          dst: { col: src.col + dCol, row: src.row + dRow },
          val: (existing?.petugas || "").trim(),
          style: parsePiketCellStyle(existing?.catatan),
        }
      })

      const dstKeys = new Set(snapshot.map((s) => makeKey(s.dst.col, s.dst.row)))

      // Pindahkan seleksi ke lokasi baru
      setAnchor({ col: selectionBounds.minCol + dCol, row: selectionBounds.minRow + dRow })
      setFocusCell({ col: selectionBounds.maxCol + dCol, row: selectionBounds.maxRow + dRow })

      const patches: CellPatch[] = []
      const tasks: Promise<void>[] = []

      // Kosongkan sel sumber yang tidak tertimpa oleh blok tujuan
      for (const item of snapshot) {
        const srcKey = makeKey(item.src.col, item.src.row)
        if (!dstKeys.has(srcKey)) {
          patches.push({
            col: item.src.col,
            row: item.src.row,
            beforeVal: item.val,
            beforeStyle: item.style,
            afterVal: "",
            afterStyle: {},
          })
          tasks.push(saveCellToDb(item.src.col, item.src.row, "", {}))
        }
      }

      // Tulis nilai & style ke sel tujuan
      for (const item of snapshot) {
        const prevDst = cellMap.get(makeKey(item.dst.col, item.dst.row))
        patches.push({
          col: item.dst.col,
          row: item.dst.row,
          beforeVal: (prevDst?.petugas || "").trim(),
          beforeStyle: parsePiketCellStyle(prevDst?.catatan),
          afterVal: item.val,
          afterStyle: item.style,
        })
        tasks.push(saveCellToDb(item.dst.col, item.dst.row, item.val, item.style))
      }

      pushHistory(patches)
      await Promise.all(tasks)
    },
    [cellMap, pushHistory, rowCount, saveCellToDb, selectedCoords, selectionBounds]
  )

  const handleUndo = useCallback(async () => {
    if (undoStack.length === 0) return
    const entry = undoStack[undoStack.length - 1]
    setUndoStack((prev) => prev.slice(0, -1))
    setRedoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), entry])

    await Promise.all(
      entry.map((p) => saveCellToDb(p.col, p.row, p.beforeVal, p.beforeStyle))
    )
  }, [saveCellToDb, undoStack])

  const handleRedo = useCallback(async () => {
    if (redoStack.length === 0) return
    const entry = redoStack[redoStack.length - 1]
    setRedoStack((prev) => prev.slice(0, -1))
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), entry])

    await Promise.all(
      entry.map((p) => saveCellToDb(p.col, p.row, p.afterVal, p.afterStyle))
    )
  }, [redoStack, saveCellToDb])

  // Keyboard navigation saat grid fokus (bukan sedang mengetik di input)
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCoord) return

    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault()
      if (e.shiftKey) {
        void handleRedo()
      } else {
        void handleUndo()
      }
      return
    }
    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault()
      void handleRedo()
      return
    }
    if (mod && e.key.toLowerCase() === "b") {
      e.preventDefault()
      void applyStyleToSelection((s) => ({ ...s, bold: !activeStyle.bold }))
      return
    }
    if (mod && e.key.toLowerCase() === "i") {
      e.preventDefault()
      void applyStyleToSelection((s) => ({ ...s, italic: !activeStyle.italic }))
      return
    }
    if (mod && e.key.toLowerCase() === "u") {
      e.preventDefault()
      void applyStyleToSelection((s) => ({
        ...s,
        underline: !activeStyle.underline,
      }))
      return
    }

    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault()
      const dCol = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
      const dRow = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
      const base = e.shiftKey ? focusCell : anchor
      const next = getNextCoord(base, dCol, dRow)
      if (next) {
        if (e.shiftKey) {
          setFocusCell(next)
        } else {
          setAnchor(next)
          setFocusCell(next)
        }
      }
      return
    }

    if (e.key === "Tab") {
      e.preventDefault()
      const next = getNextCoord(anchor, e.shiftKey ? -1 : 1, 0, true)
      if (next) {
        setAnchor(next)
        setFocusCell(next)
      }
      return
    }

    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault()
      openEditAt(anchor)
      return
    }

    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault()
      void clearSelection()
      return
    }

    // Langsung mulai mengetik karakter apa pun (seperti Excel / Sheets!)
    if (e.key.length === 1 && !mod && !e.altKey) {
      e.preventDefault()
      openEditAt(anchor, e.key)
    }
  }

  const isAnySaving = savingKeys.size > 0

  return (
    <div className="space-y-3">
      {/* Spreadsheet Toolbar di Paling Atas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          {/* Undo & Redo */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Undo (Ctrl+Z)"
            disabled={undoStack.length === 0}
            onClick={() => void handleUndo()}
            className="size-8 rounded-lg"
          >
            <Undo2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            disabled={redoStack.length === 0}
            onClick={() => void handleRedo()}
            className="size-8 rounded-lg"
          >
            <Redo2 className="size-3.5" />
          </Button>

          <span className="mx-1.5 h-5 w-px bg-border" />

          {/* Format Teks: Bold, Italic, Underline */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Tebal (Ctrl+B)"
            onClick={() =>
              void applyStyleToSelection((s) => ({
                ...s,
                bold: !activeStyle.bold,
              }))
            }
            className={cn(
              "size-8 rounded-lg",
              activeStyle.bold && "bg-primary/15 text-primary"
            )}
          >
            <Bold className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Miring (Ctrl+I)"
            onClick={() =>
              void applyStyleToSelection((s) => ({
                ...s,
                italic: !activeStyle.italic,
              }))
            }
            className={cn(
              "size-8 rounded-lg",
              activeStyle.italic && "bg-primary/15 text-primary"
            )}
          >
            <Italic className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Garis bawah (Ctrl+U)"
            onClick={() =>
              void applyStyleToSelection((s) => ({
                ...s,
                underline: !activeStyle.underline,
              }))
            }
            className={cn(
              "size-8 rounded-lg",
              activeStyle.underline && "bg-primary/15 text-primary"
            )}
          >
            <Underline className="size-3.5" />
          </Button>

          <span className="mx-1.5 h-5 w-px bg-border" />

          {/* Warna Highlight Sel */}
          <div className="flex items-center gap-1 px-1">
            {BG_PRESETS.map((preset) => {
              const active = (activeStyle.bg || "none") === preset.key
              return (
                <button
                  key={preset.key}
                  type="button"
                  title={preset.label}
                  onClick={() =>
                    void applyStyleToSelection((s) => ({
                      ...s,
                      bg: preset.key,
                    }))
                  }
                  className={cn(
                    "size-5 rounded-full border transition-transform hover:scale-110",
                    preset.dotClass,
                    active && "ring-2 ring-primary ring-offset-1 ring-offset-card"
                  )}
                />
              )
            })}
          </div>
        </div>

        {/* Status Simpan & Export PDF */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {isAnySaving && (
            <span className="inline-flex items-center gap-1 text-primary">
              <Loader2 className="size-3 animate-spin" />
              Menyimpan...
            </span>
          )}
          {!isAnySaving && justSaved && (
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <Check className="size-3" />
              Tersimpan
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPdfModalOpen(true)}
            className="h-8 gap-1.5 rounded-lg text-xs text-foreground"
          >
            <FileDown className="size-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Tabel Spreadsheet 7 Hari x 20+ Baris */}
      <div
        ref={gridRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        className="overflow-x-auto rounded-xl border border-border bg-card outline-none focus-visible:ring-1 focus-visible:ring-primary/40"
      >
        <table className="w-full min-w-[920px] border-collapse select-none text-xs">
          <thead>
            <tr className="border-b border-border bg-secondary/40 text-left">
              <th className="w-11 border-r border-border px-2.5 py-2.5 text-center font-mono text-[11px] font-semibold text-muted-foreground">
                No
              </th>
              {RAMADHAN_DAYS.map((day) => (
                <th
                  key={day}
                  className="w-[13.5%] border-r border-border px-3 py-2.5 font-semibold text-foreground last:border-r-0"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Array.from({ length: rowCount }, (_, i) => {
              const rowIndex = i + 1
              return (
                <tr key={rowIndex}>
                  <td className="border-r border-border bg-secondary/20 px-2 py-1.5 text-center font-mono text-[11px] text-muted-foreground tabular-nums">
                    {rowIndex}
                  </td>

                  {RAMADHAN_DAYS.map((day, colIndex) => {
                    const key = makeKey(colIndex, rowIndex)
                    const existing = cellMap.get(key)
                    const style = parsePiketCellStyle(existing?.catatan)
                    const isEditing =
                      editingCoord?.col === colIndex &&
                      editingCoord?.row === rowIndex
                    const selected = isInSelection(colIndex, rowIndex)
                    const isTopLeftSelected =
                      colIndex === selectionBounds.minCol &&
                      rowIndex === selectionBounds.minRow
                    const isDropPreview = isInDropPreview(colIndex, rowIndex)
                    const isSaving = savingKeys.has(key)

                    return (
                      <td
                        key={key}
                        onMouseDown={(e) => {
                          if (isEditing) return
                          // Biarkan drag-handle menangani drag-move sendiri
                          if ((e.target as HTMLElement).closest("[data-drag-handle]")) {
                            return
                          }
                          e.preventDefault()
                          gridRef.current?.focus()
                          if (e.shiftKey) {
                            setFocusCell({ col: colIndex, row: rowIndex })
                          } else {
                            setAnchor({ col: colIndex, row: rowIndex })
                            setFocusCell({ col: colIndex, row: rowIndex })
                            setIsSelecting(true)
                          }
                        }}
                        onMouseEnter={() => {
                          if (isSelecting && !isEditing) {
                            setFocusCell({ col: colIndex, row: rowIndex })
                          }
                        }}
                        onDoubleClick={() => {
                          openEditAt({ col: colIndex, row: rowIndex })
                        }}
                        onDragOver={(e) => {
                          if (!isDraggingMove) return
                          e.preventDefault()
                          if (
                            dropTarget?.col !== colIndex ||
                            dropTarget?.row !== rowIndex
                          ) {
                            setDropTarget({ col: colIndex, row: rowIndex })
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          if (!isDraggingMove) return
                          setIsDraggingMove(false)
                          setDropTarget(null)
                          void executeDragMove({ col: colIndex, row: rowIndex })
                        }}
                        className={cn(
                          "relative border-r border-border p-0 align-middle last:border-r-0 transition-colors",
                          getPiketBgClass(style.bg),
                          selected && !isEditing && "bg-primary/10",
                          isDropPreview && "ring-2 ring-inset ring-emerald-500 bg-emerald-500/10"
                        )}
                      >
                        {/* Border blok seleksi */}
                        {selected && !isEditing && (
                          <div
                            className={cn(
                              "pointer-events-none absolute inset-0 z-10",
                              rowIndex === selectionBounds.minRow && "border-t-2 border-t-primary",
                              rowIndex === selectionBounds.maxRow && "border-b-2 border-b-primary",
                              colIndex === selectionBounds.minCol && "border-l-2 border-l-primary",
                              colIndex === selectionBounds.maxCol && "border-r-2 border-r-primary"
                            )}
                          />
                        )}

                        {isEditing ? (
                          <div className="relative z-20">
                            <input
                              ref={inputRef}
                              type="text"
                              value={draftValue}
                              onChange={(e) => {
                                setDraftValue(e.target.value)
                                setHasTyped(true)
                                setHighlightIdx(-1)
                              }}
                              onBlur={() => {
                                if (skipBlurForKeyRef.current === key) {
                                  skipBlurForKeyRef.current = null
                                  return
                                }
                                commitEdit({ col: colIndex, row: rowIndex }, draftValue)
                              }}
                              onKeyDown={(e) => {
                                const el = e.currentTarget
                                const allSelected =
                                  el.selectionStart === 0 &&
                                  el.selectionEnd === el.value.length

                                if (e.key === "Tab") {
                                  e.preventDefault()
                                  const picked =
                                    highlightIdx >= 0 && suggestions[highlightIdx]
                                      ? suggestions[highlightIdx].label
                                      : draftValue
                                  const next = getNextCoord(
                                    { col: colIndex, row: rowIndex },
                                    e.shiftKey ? -1 : 1,
                                    0,
                                    true
                                  )
                                  skipBlurForKeyRef.current = key
                                  commitEdit(
                                    { col: colIndex, row: rowIndex },
                                    picked,
                                    next,
                                    true
                                  )
                                } else if (e.key === "ArrowRight") {
                                  const atEnd =
                                    !hasTyped ||
                                    allSelected ||
                                    (el.selectionStart === el.value.length &&
                                      el.selectionEnd === el.value.length)
                                  if (atEnd) {
                                    e.preventDefault()
                                    const next = getNextCoord(
                                      { col: colIndex, row: rowIndex },
                                      1,
                                      0
                                    )
                                    if (next) {
                                      skipBlurForKeyRef.current = key
                                      commitEdit(
                                        { col: colIndex, row: rowIndex },
                                        draftValue,
                                        next,
                                        false
                                      )
                                    }
                                  }
                                } else if (e.key === "ArrowLeft") {
                                  const atStart =
                                    !hasTyped ||
                                    allSelected ||
                                    (el.selectionStart === 0 &&
                                      el.selectionEnd === 0)
                                  if (atStart) {
                                    e.preventDefault()
                                    const next = getNextCoord(
                                      { col: colIndex, row: rowIndex },
                                      -1,
                                      0
                                    )
                                    if (next) {
                                      skipBlurForKeyRef.current = key
                                      commitEdit(
                                        { col: colIndex, row: rowIndex },
                                        draftValue,
                                        next,
                                        false
                                      )
                                    }
                                  }
                                } else if (e.key === "ArrowDown") {
                                  e.preventDefault()
                                  if (suggestions.length > 0) {
                                    setHighlightIdx((prev) =>
                                      prev < suggestions.length - 1 ? prev + 1 : 0
                                    )
                                  } else {
                                    const next = getNextCoord(
                                      { col: colIndex, row: rowIndex },
                                      0,
                                      1
                                    )
                                    if (next) {
                                      skipBlurForKeyRef.current = key
                                      commitEdit(
                                        { col: colIndex, row: rowIndex },
                                        draftValue,
                                        next,
                                        false
                                      )
                                    }
                                  }
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault()
                                  if (suggestions.length > 0) {
                                    setHighlightIdx((prev) =>
                                      prev > 0 ? prev - 1 : suggestions.length - 1
                                    )
                                  } else {
                                    const next = getNextCoord(
                                      { col: colIndex, row: rowIndex },
                                      0,
                                      -1
                                    )
                                    if (next) {
                                      skipBlurForKeyRef.current = key
                                      commitEdit(
                                        { col: colIndex, row: rowIndex },
                                        draftValue,
                                        next,
                                        false
                                      )
                                    }
                                  }
                                } else if (e.key === "Enter") {
                                  e.preventDefault()
                                  const picked =
                                    highlightIdx >= 0 && suggestions[highlightIdx]
                                      ? suggestions[highlightIdx].label
                                      : draftValue
                                  const next = getNextCoord(
                                    { col: colIndex, row: rowIndex },
                                    0,
                                    1
                                  )
                                  skipBlurForKeyRef.current = key
                                  commitEdit(
                                    { col: colIndex, row: rowIndex },
                                    picked,
                                    next,
                                    false
                                  )
                                } else if (e.key === "Escape") {
                                  e.preventDefault()
                                  skipBlurForKeyRef.current = key
                                  setEditingCoord(null)
                                  setHasTyped(false)
                                  setHighlightIdx(-1)
                                  gridRef.current?.focus()
                                }
                              }}
                              placeholder="Ketik nama..."
                              autoComplete="off"
                              className={cn(
                                "h-9 w-full bg-card px-2.5 text-xs text-foreground outline-none ring-2 ring-inset ring-primary",
                                style.bold && "font-bold",
                                style.italic && "italic",
                                style.underline && "underline"
                              )}
                            />

                            {suggestions.length > 0 && (
                              <div className="absolute top-full left-0 z-50 mt-0.5 w-48 overflow-hidden rounded-lg border border-border bg-popover shadow-md">
                                <div className="max-h-44 overflow-y-auto p-1">
                                  {suggestions.map((s, idx) => (
                                    <button
                                      key={s.id}
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault()
                                        skipBlurForKeyRef.current = key
                                        const next = getNextCoord(
                                          { col: colIndex, row: rowIndex },
                                          0,
                                          1
                                        )
                                        commitEdit(
                                          { col: colIndex, row: rowIndex },
                                          s.label,
                                          next,
                                          false
                                        )
                                      }}
                                      className={cn(
                                        "flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs text-popover-foreground transition-colors",
                                        idx === highlightIdx
                                          ? "bg-accent font-semibold text-foreground"
                                          : "hover:bg-accent"
                                      )}
                                    >
                                      {s.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="group/cell relative flex h-9 w-full cursor-cell items-center justify-between gap-1 px-2.5">
                            <span
                              className={cn(
                                "truncate text-foreground",
                                style.bold ? "font-bold" : "font-medium",
                                style.italic && "italic",
                                style.underline && "underline",
                                !existing?.petugas && "text-transparent"
                              )}
                            >
                              {existing?.petugas || "—"}
                            </span>

                            <div className="flex shrink-0 items-center gap-0.5">
                              {isSaving && (
                                <Loader2 className="size-3 animate-spin text-primary" />
                              )}
                              {isTopLeftSelected && !isSaving && (
                                <span
                                  data-drag-handle
                                  draggable
                                  title="Seret untuk memindahkan blok terpilih"
                                  onDragStart={(e) => {
                                    e.dataTransfer.effectAllowed = "move"
                                    e.dataTransfer.setData("text/plain", key)
                                    setIsDraggingMove(true)
                                  }}
                                  onDragEnd={() => {
                                    setIsDraggingMove(false)
                                    setDropTarget(null)
                                  }}
                                  className="inline-flex size-5 cursor-grab items-center justify-center rounded text-primary/70 hover:bg-primary/15 hover:text-primary active:cursor-grabbing"
                                >
                                  <GripVertical className="size-3.5" />
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Tambah baris bila butuh lebih dari 20 */}
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setExtraRows((prev) => prev + 5)}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="size-3.5" />
          Tambah 5 Baris
        </Button>
      </div>

      {/* Modal Opsi Export PDF per Nama (urut RT + Stabilo + Spare) */}
      <Dialog open={pdfModalOpen} onOpenChange={setPdfModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="size-4 text-primary" />
              Export PDF Jadwal Piket
            </DialogTitle>
            <DialogDescription>
              Export jadwal piket Ramadhan ke file PDF siap cetak.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs">
            {/* Halaman Spare */}
            <div className="space-y-1.5">
              <label
                htmlFor="pdf-spare-pages"
                className="block font-semibold text-foreground"
              >
                Halaman Spare (Tanpa Stabilo, di Akhir)
              </label>
              <Input
                id="pdf-spare-pages"
                type="number"
                min={0}
                max={50}
                value={pdfSparePages}
                onChange={(e) =>
                  setPdfSparePages(
                    Math.max(0, Math.min(50, Number(e.target.value) || 0))
                  )
                }
                className="h-8 w-28 font-mono text-xs"
              />
            </div>

            {/* Orientasi & Warna Stabilo */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <p className="font-semibold text-foreground">Orientasi Kertas</p>
                <div className="flex gap-1.5">
                  {(["landscape", "portrait"] as const).map((ori) => (
                    <button
                      key={ori}
                      type="button"
                      onClick={() => setPdfOrientation(ori)}
                      className={cn(
                        "flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium capitalize transition-colors",
                        pdfOrientation === ori
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {ori}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-foreground">Warna Stabilo</p>
                <div className="flex items-center gap-2 pt-1">
                  {(Object.keys(STABILO_COLORS) as StabiloColorKey[]).map((key) => {
                    const c = STABILO_COLORS[key]
                    return (
                      <button
                        key={key}
                        type="button"
                        title={c.label}
                        onClick={() => setPdfStabilo(key)}
                        className={cn(
                          "size-6 rounded-full border transition-transform hover:scale-110",
                          c.swatchClass,
                          pdfStabilo === key &&
                            "ring-2 ring-primary ring-offset-2 ring-offset-background"
                        )}
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Catatan NB */}
            <div className="space-y-1.5">
              <label
                htmlFor="pdf-nb"
                className="block font-semibold text-foreground"
              >
                Catatan (NB)
              </label>
              <Textarea
                id="pdf-nb"
                rows={4}
                value={pdfNb}
                onChange={(e) => setPdfNb(e.target.value)}
                placeholder="Catatan tambahan di bawah tabel..."
                className="text-xs leading-relaxed"
              />
            </div>

            {/* Preview Jumlah Halaman & Distribusi RT */}
            <div className="rounded-xl border border-border bg-secondary/35 p-3">
              <p className="font-semibold text-foreground">
                Total akan di-generate:{" "}
                <span className="font-mono text-primary">
                  {totalPdfPages} halaman
                </span>{" "}
                <span className="font-normal text-muted-foreground">
                  ({pdfPeoplePreview.length} nama + {pdfSparePages} spare)
                </span>
              </p>
              {pdfRtSummary.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {pdfRtSummary.map(([rt, count]) => (
                    <span
                      key={rt}
                      className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                    >
                      {rt}: <strong className="text-foreground">{count}</strong>
                    </span>
                  ))}
                  {pdfSparePages > 0 && (
                    <span className="rounded-md border border-dashed border-border bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      Spare: <strong className="text-foreground">{pdfSparePages}</strong>
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  Belum ada nama petugas di tabel.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPdfModalOpen(false)}
              disabled={exportingPdf}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleGeneratePdf()}
              disabled={exportingPdf || totalPdfPages === 0}
              className="gap-1.5"
            >
              {exportingPdf ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <FileDown className="size-3.5" />
              )}
              Generate PDF ({totalPdfPages} Hal.)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
