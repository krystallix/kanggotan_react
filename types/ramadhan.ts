export type RamadhanEdisi = {
  hijri_year: number
  masehi_year: number | null
  tema: string
  deskripsi: string | null
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  lokasi: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export type RamadhanPanitia = {
  id: number
  hijri_year: number
  nama: string
  jabatan: string
  seksi: string
  kontak: string | null
  catatan: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export type RamadhanPiket = {
  id: number
  hijri_year: number
  hari_ke: number | null
  tanggal: string | null
  jenis_piket: string
  petugas: string
  koordinator: string | null
  kontak: string | null
  waktu: string | null
  catatan: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export type PiketCellBg = "none" | "emerald" | "amber" | "sky" | "rose"

export type PiketCellStyle = {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  bg?: PiketCellBg
}

export function parsePiketCellStyle(raw: string | null | undefined): PiketCellStyle {
  if (!raw || !raw.trim().startsWith("{")) return {}
  try {
    const parsed = JSON.parse(raw) as Partial<PiketCellStyle>
    return {
      bold: Boolean(parsed.bold),
      italic: Boolean(parsed.italic),
      underline: Boolean(parsed.underline),
      bg:
        parsed.bg === "emerald" ||
        parsed.bg === "amber" ||
        parsed.bg === "sky" ||
        parsed.bg === "rose"
          ? parsed.bg
          : "none",
    }
  } catch {
    return {}
  }
}

export function serializePiketCellStyle(style: PiketCellStyle): string | null {
  const clean: PiketCellStyle = {}
  if (style.bold) clean.bold = true
  if (style.italic) clean.italic = true
  if (style.underline) clean.underline = true
  if (style.bg && style.bg !== "none") clean.bg = style.bg
  if (Object.keys(clean).length === 0) return null
  return JSON.stringify(clean)
}

export function getPiketBgClass(bg: PiketCellBg | undefined): string {
  switch (bg) {
    case "emerald":
      return "bg-emerald-500/15 dark:bg-emerald-500/20"
    case "amber":
      return "bg-amber-500/15 dark:bg-amber-500/20"
    case "sky":
      return "bg-sky-500/15 dark:bg-sky-500/20"
    case "rose":
      return "bg-rose-500/15 dark:bg-rose-500/20"
    default:
      return ""
  }
}
