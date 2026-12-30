import { parsePiketCellStyle, type RamadhanPiket } from "@/types/ramadhan"

export const EXPORT_DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const

export type StabiloColorKey = "yellow" | "green" | "pink" | "blue"

export const STABILO_COLORS: Record<
  StabiloColorKey,
  { label: string; rgb: [number, number, number]; swatchClass: string }
> = {
  yellow: {
    label: "Kuning Stabilo",
    rgb: [254, 240, 138],
    swatchClass: "bg-yellow-300 border-yellow-400",
  },
  green: {
    label: "Hijau Stabilo",
    rgb: [187, 247, 208],
    swatchClass: "bg-green-300 border-green-400",
  },
  pink: {
    label: "Pink Stabilo",
    rgb: [251, 207, 232],
    swatchClass: "bg-pink-300 border-pink-400",
  },
  blue: {
    label: "Biru Stabilo",
    rgb: [186, 230, 253],
    swatchClass: "bg-sky-300 border-sky-400",
  },
}

export type PiketPersonEntry = {
  key: string
  label: string
  rtNumber: number
  rtLabel: string
}

export function extractRtNumber(text: string): number {
  const match = text.match(/\bRT\s*0*(\d+)\b/i)
  if (!match) return Number.POSITIVE_INFINITY
  const num = Number(match[1])
  return Number.isFinite(num) ? num : Number.POSITIVE_INFINITY
}

/**
 * Mengumpulkan seluruh nama unik pada tabel piket (Senin-Minggu),
 * lalu mengurutkan per RT (RT 1, RT 2, RT 3, ..., tanpa RT di akhir),
 * kemudian alfabetis per nama.
 */
export function collectSortedPiketPeople(
  piketList: RamadhanPiket[]
): PiketPersonEntry[] {
  const allowedDays = new Set(EXPORT_DAYS.map((d) => d.toLowerCase()))
  const map = new Map<string, PiketPersonEntry>()

  for (const item of piketList) {
    if (!allowedDays.has(item.jenis_piket.trim().toLowerCase())) continue
    const label = item.petugas.trim()
    if (!label) continue
    const key = label.toLowerCase()
    if (map.has(key)) continue

    const rtNumber = extractRtNumber(label)
    map.set(key, {
      key,
      label,
      rtNumber,
      rtLabel: Number.isFinite(rtNumber) ? `RT ${rtNumber}` : "Lainnya",
    })
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.rtNumber !== b.rtNumber) return a.rtNumber - b.rtNumber
    return a.label.localeCompare(b.label, "id-ID", { sensitivity: "base" })
  })
}

export const DEFAULT_PIKET_NB = `- Bagi yang berhalangan hadir saat piket silahkan mencari pengganti
- Tidak hadir tanpa alasan yang jelas, dan tidak ada pengganti maka dikenakan denda 20rb.
- Teks Tebal adalah koordinator masing-masing piket`

export async function exportRamadhanPiketPdf(params: {
  hijriYear: number
  piketList: RamadhanPiket[]
  totalRows: number
  sparePages: number
  orientation: "landscape" | "portrait"
  stabiloColor: StabiloColorKey
  nbText?: string
}): Promise<{ pageCount: number; filename: string }> {
  const {
    hijriYear,
    piketList,
    totalRows: requestedRows,
    sparePages,
    orientation,
    stabiloColor,
    nbText = "",
  } = params

  const people = collectSortedPiketPeople(piketList)
  const safeSpare = Math.max(0, Math.min(50, Math.floor(sparePages || 0)))
  const totalPages = people.length + safeSpare

  if (totalPages === 0) {
    throw new Error(
      "Belum ada nama petugas di tabel dan jumlah halaman spare = 0."
    )
  }

  const cellMap = new Map<string, RamadhanPiket>()
  let maxSavedRow = 0
  for (const item of piketList) {
    const matchedDay = EXPORT_DAYS.find(
      (d) => d.toLowerCase() === item.jenis_piket.trim().toLowerCase()
    )
    if (matchedDay && item.sort_order >= 1) {
      cellMap.set(`${matchedDay}::${item.sort_order}`, item)
      if (item.sort_order > maxSavedRow) maxSavedRow = item.sort_order
    }
  }

  // Pastikan baris kosong tetap digambar sesuai jumlah baris yang diminta
  const totalRows = Math.max(1, maxSavedRow, Math.floor(requestedRows || 20))
  const stabiloRgb = STABILO_COLORS[stabiloColor].rgb

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ])

  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 12
  const headRow = ["No", ...EXPORT_DAYS]

  // Data tabel baris 1..totalRows (termasuk baris kosong)
  const bodyRows: string[][] = []
  for (let r = 1; r <= totalRows; r++) {
    const row: string[] = [String(r)]
    for (const day of EXPORT_DAYS) {
      const cell = cellMap.get(`${day}::${r}`)
      row.push(cell?.petugas?.trim() || "")
    }
    bodyRows.push(row)
  }

  const trimmedNb = nbText.trim()
  const compact = totalRows > 20 || orientation === "portrait"
  const fontSize = compact ? 8 : 9
  const cellPadding = compact ? 1.5 : 2.0

  const renderPage = (
    pageIdx: number,
    person: PiketPersonEntry | null
  ) => {
    if (pageIdx > 0) {
      doc.addPage("a4", orientation)
    }

    // Header kiri
    doc.setFont("helvetica", "bold")
    doc.setFontSize(13)
    doc.setTextColor(20, 20, 20)
    doc.text(`JADWAL PIKET RAMADHAN ${hijriYear} H`, marginX, 14)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(95, 95, 95)
    doc.text("Masjid At-Ta'awun Kanggotan Lor", marginX, 19.5)

    // Header kanan: Nama & RT + nomor halaman (tanpa kata "Untuk:")
    if (person) {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(11)
      doc.setTextColor(20, 20, 20)
      doc.text(person.label, pageWidth - marginX, 14, { align: "right" })

      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      doc.setTextColor(120, 120, 120)
      doc.text(
        `Hal. ${pageIdx + 1} / ${totalPages}`,
        pageWidth - marginX,
        19.5,
        { align: "right" }
      )
    } else {
      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      doc.setTextColor(120, 120, 120)
      doc.text(
        `Spare  •  Hal. ${pageIdx + 1} / ${totalPages}`,
        pageWidth - marginX,
        19.5,
        { align: "right" }
      )
    }

    autoTable(doc, {
      startY: 24,
      margin: { left: marginX, right: marginX, bottom: trimmedNb ? 22 : 10 },
      head: [headRow],
      body: bodyRows,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize,
        cellPadding,
        minCellHeight: compact ? 5.6 : 6.6,
        textColor: [28, 28, 28],
        lineColor: [212, 212, 216],
        lineWidth: 0.2,
        valign: "middle",
      },
      headStyles: {
        fillColor: [24, 24, 27],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        halign: "center",
      },
      columnStyles: {
        0: {
          cellWidth: 10,
          halign: "center",
          fillColor: [244, 244, 245],
          textColor: [113, 113, 122],
          fontStyle: "bold",
        },
      },
      didParseCell: (hookData) => {
        if (hookData.section !== "body" || hookData.column.index === 0) return

        const day = EXPORT_DAYS[hookData.column.index - 1]
        const rowIndex = hookData.row.index + 1
        const cell = cellMap.get(`${day}::${rowIndex}`)
        const cellText = (cell?.petugas || "").trim()

        if (!cellText) return

        const style = parsePiketCellStyle(cell?.catatan)
        const isTargetPerson =
          person !== null && cellText.toLowerCase() === person.key

        if (isTargetPerson) {
          hookData.cell.styles.fillColor = stabiloRgb
          hookData.cell.styles.fontStyle = style.italic ? "bolditalic" : "bold"
          hookData.cell.styles.textColor = [15, 15, 15]
        } else {
          if (style.bold && style.italic) {
            hookData.cell.styles.fontStyle = "bolditalic"
          } else if (style.bold) {
            hookData.cell.styles.fontStyle = "bold"
          } else if (style.italic) {
            hookData.cell.styles.fontStyle = "italic"
          }
        }
      },
    })

    // Cetak catatan NB di bawah tabel jika diisi
    if (trimmedNb) {
      const tableEndY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } })
          .lastAutoTable?.finalY ?? 170
      const pageHeight = doc.internal.pageSize.getHeight()
      let y = Math.min(tableEndY + 5.5, pageHeight - 18)

      doc.setFont("helvetica", "bold")
      doc.setFontSize(8.5)
      doc.setTextColor(30, 30, 30)
      doc.text("NB:", marginX, y)

      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      doc.setTextColor(60, 60, 60)

      const maxTextWidth = pageWidth - marginX * 2 - 8
      const rawLines = trimmedNb
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)

      for (const rawLine of rawLines) {
        const wrapped = doc.splitTextToSize(rawLine, maxTextWidth) as string[]
        for (const wLine of wrapped) {
          doc.text(wLine, marginX + 8, y)
          y += 3.8
        }
      }
    }
  }

  // 1. Halaman per nama (urut RT 1 -> RT 2 -> ..., masing-masing distabilo)
  people.forEach((person, idx) => {
    renderPage(idx, person)
  })

  // 2. Halaman spare di paling akhir (tanpa stabilo)
  for (let s = 0; s < safeSpare; s++) {
    renderPage(people.length + s, null)
  }

  const filename = `Jadwal_Piket_Ramadhan_${hijriYear}H.pdf`
  doc.save(filename)

  return { pageCount: totalPages, filename }
}
