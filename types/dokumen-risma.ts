import type { DataRismaRole } from "@/types/data-risma"

export type DokumenRismaJenis = "undangan" | "surat_izin" | "pawartos"

export type DokumenTtd = {
  id: number
  nama: string
  jabatan: string
  image_url: string
  is_default: boolean
  created_at?: string
  updated_at?: string
}

export const DEFAULT_TTD_FALLBACK: DokumenTtd = {
  id: 0,
  nama: "Annisa Eka",
  jabatan: "Sekretaris",
  image_url: "/ttd-annisa-eka.png",
  is_default: true,
}

export type UndanganOrientasi = "landscape" | "portrait"
export type UndanganPerLembar = 1 | 2 | 3

export type UndanganPayload = {
  penerima_roles: DataRismaRole[]
  tanggal_acara: string // YYYY-MM-DD (dipakai untuk Hari & Tanggal)
  catatan_hari: string // opsional, mis. "( Malam Minggu )"
  waktu: string
  tempat: string
  acara: string
  sekretaris: string
  ttd_url?: string
  ttd_elektronik?: boolean
  nb: string // catatan paling bawah (opsional)
  orientasi: UndanganOrientasi
  per_lembar: UndanganPerLembar
  // Field teks opsional (default mengikuti template baku RISMA)
  paragraf_pembuka?: string
  paragraf_penutup?: string
}

export type SuratIzinPayload = {
  hal: string
  kepada: string
  di_tempat: string
  salam_pembuka: string
  paragraf_pembuka: string
  nama_penerima_izin: string
  label_identitas: string // default "Kelas" (bisa diubah mis. "Jabatan" / "NIM")
  nilai_identitas: string // mis. "X Fase e 3"
  keterangan_izin: string
  paragraf_penutup: string
  sekretaris: string
  ttd_url?: string
  ttd_elektronik?: boolean
}

export const DEFAULT_PAWARTOS_DUSUN = [
  "Kerto Lor",
  "Kerto Tengah",
  "Kerto Kidul",
  "Kanggotan Kidul",
  "Bedukan",
  "Tobratan",
  "Kauman",
  "Karet",
  "Pungkuran",
  "Brajan",
  "Wonokromo",
  "Jejeran",
  "Ketonggo",
  "Jati",
  "Sareyan",
] as const

export type PawartosPayload = {
  kagem_yth: string // opsional, kosong = garis tulis tangan
  wonten_ing_tujuan: string // opsional jika daftar dusun dimatikan
  gunakan_daftar_dusun: boolean // default true
  daftar_dusun: string[] // default 15 dusun sekitar Kanggotan
  jumlah_cetak: number // default 25 lembar
  usia: string // mis. "66 Tahun"
  alamat: string // mis. "Kanggotan Lor RT 01, Pleret, Pleret, Bantul"
  wafat_tanggal: string // YYYY-MM-DD (otomatis hitung Dinten + Pasaran & Tanggal)
  wafat_pukul: string // mis. "13.00 WIB"
  wafat_tempat: string // mis. "Dusun Kanggotan Lor"
  pemakaman_tanggal: string // YYYY-MM-DD (otomatis hitung Dinten + Pasaran & Tanggal)
  pemakaman_pukul: string // mis. "17.00 WIB"
  pemakaman_lokasi: string // mis. "Makam Kanggotan Lor"
  keluarga_berduka: string // multi-baris, 1 baris = 1 nama
}

export type DokumenRismaPayload =
  | UndanganPayload
  | SuratIzinPayload
  | PawartosPayload

export type DokumenRisma = {
  id: number
  jenis: DokumenRismaJenis
  nomor_surat: string
  judul: string
  tanggal_surat: string
  payload: Record<string, unknown>
  verify_token?: string
  signed_at?: string
  created_by: string
  created_at?: string
  updated_at?: string
}

export type DokumenRismaFormValues = {
  jenis: DokumenRismaJenis
  nomor_surat: string
  judul: string
  tanggal_surat: string
  payload: Record<string, unknown>
  verify_token?: string
  signed_at?: string
  created_by?: string
}

export function generateVerifyToken(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  let out = "KGT-"
  const bytes = new Uint8Array(8)
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
    for (let i = 0; i < 8; i++) {
      out += chars[bytes[i] % chars.length]
    }
  } else {
    for (let i = 0; i < 8; i++) {
      out += chars[Math.floor(Math.random() * chars.length)]
    }
  }
  return out
}

export function formatSignedWIB(iso?: string): { dateStr: string; timeStr: string } {
  const d = iso ? new Date(iso) : new Date()
  const valid = !Number.isNaN(d.getTime()) ? d : new Date()
  const parts = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(valid)

  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00"
  return {
    dateStr: `${get("day")}-${get("month")}-${get("year")}`,
    timeStr: `${get("hour")}:${get("minute")}:${get("second")} WIB`,
  }
}

export const DOKUMEN_RISMA_META: Record<
  DokumenRismaJenis,
  {
    label: string
    title: string
    description: string
    judulLabel: string
    judulPlaceholder: string
    showNomorSurat: boolean
    nomorPlaceholder: string
    emptyText: string
  }
> = {
  undangan: {
    label: "Undangan",
    title: "Buat Undangan",
    description: "Kelola, buat, dan cetak undangan kegiatan RISMA.",
    judulLabel: "Acara",
    judulPlaceholder: "mis. Rapat Suran, Persiapan Agustusan, dll",
    showNomorSurat: true,
    nomorPlaceholder: "mis. 01/RISMA/Kgt/XII/2026",
    emptyText: "Belum ada undangan tersimpan.",
  },
  surat_izin: {
    label: "Surat Izin",
    title: "Buat Surat Izin",
    description:
      "Kelola, buat, dan cetak surat permohonan izin kegiatan atau dispensasi anggota RISMA.",
    judulLabel: "Nama yang Diizinkan",
    judulPlaceholder: "mis. Zolla Arga Rasya Wibowo",
    showNomorSurat: true,
    nomorPlaceholder: "mis. 39/RISMA/Kgt/VIII/2026",
    emptyText: "Belum ada surat izin tersimpan.",
  },
  pawartos: {
    label: "Pawartos",
    title: "Buat Pawartos",
    description:
      "Kelola, buat, dan bagikan pawartos lelayu (berita duka cita) warga Kanggotan Lor.",
    judulLabel: "Nama Almarhum / Almarhumah",
    judulPlaceholder: "mis. Bapak H. Ahmad ... / Ibu Hj. Siti ...",
    showNomorSurat: false,
    nomorPlaceholder: "",
    emptyText: "Belum ada pawartos tersimpan.",
  },
}

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
] as const

export function toRomanMonth(monthIndex1Based: number): string {
  return ROMAN_MONTHS[monthIndex1Based - 1] || "I"
}

export function generateNomorSurat(
  seq: number,
  tanggalISO: string
): string {
  const d = new Date(`${tanggalISO}T00:00:00`)
  const valid = !Number.isNaN(d.getTime())
  const month = valid ? d.getMonth() + 1 : new Date().getMonth() + 1
  const year = valid ? d.getFullYear() : new Date().getFullYear()
  const roman = toRomanMonth(month)
  const num = String(Math.max(1, seq)).padStart(2, "0")
  return `${num}/RISMA/Kgt/${roman}/${year}`
}

export function extractNextSequence(items: DokumenRisma[]): number {
  let maxSeq = 0
  for (const item of items) {
    const match = (item.nomor_surat || "").trim().match(/^(\d+)\//)
    if (match) {
      const n = Number.parseInt(match[1], 10)
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n
    }
  }
  return maxSeq > 0 ? maxSeq + 1 : items.length + 1
}

export function getDefaultUndanganPayload(): UndanganPayload {
  return {
    penerima_roles: ["risma"],
    tanggal_acara: "",
    catatan_hari: "",
    waktu: "19.30 WIB ( Habis Isya )",
    tempat: "Gedung Sekretariat RISMA",
    acara: "",
    sekretaris: "Annisa Eka",
    ttd_url: "/ttd-annisa-eka.png",
    ttd_elektronik: true,
    nb: "Harap membawa uang iuran Rp10.000",
    orientasi: "landscape",
    per_lembar: 3,
    paragraf_pembuka:
      "Mengharap dengan sangat kehadiran Sdr/i Remaja Islam Masjid At-Ta'awun dalam pertemuan rutin yang insya Allah akan diselenggarakan besok pada:",
    paragraf_penutup:
      "Demikian undangan ini kami sampaikan, atas kehadirannya kami ucapkan terima kasih.",
  }
}

export function getDefaultSuratIzinPayload(): SuratIzinPayload {
  return {
    hal: "Permohonan Surat Izin",
    kepada: "Bpk/Ibu Guru",
    di_tempat: "Tempat",
    salam_pembuka: "Assalamu'alaikum Wr.Wb.",
    paragraf_pembuka:
      "Sehubungan dengan diadakannya kegiatan upacara bendera memperingati Hari Ulang Tahun Republik Indonesia di Dusun Kanggotan Lor, maka kami selaku pengurus dari RISMA Kanggotan Lor bermaksud mengajukan surat izin untuk siswa yang bernama :",
    nama_penerima_izin: "",
    label_identitas: "Kelas",
    nilai_identitas: "",
    keterangan_izin:
      "Untuk tidak dapat berangkat sekolah karena menjadi petugas upacara di Dusun Kanggotan Lor.",
    paragraf_penutup:
      "Demikian Surat ini kami sampaikan, Atas perhatian Bapak/Ibu untuk memberikan izin tidak berangkat sekolah, kami ucapkan terima kasih.",
    sekretaris: "Annisa Eka",
    ttd_url: "/ttd-annisa-eka.png",
    ttd_elektronik: true,
  }
}

export function getDefaultPawartosPayload(): PawartosPayload {
  return {
    kagem_yth: "",
    wonten_ing_tujuan: "",
    gunakan_daftar_dusun: true,
    daftar_dusun: [...DEFAULT_PAWARTOS_DUSUN],
    jumlah_cetak: 25,
    usia: "",
    alamat: "Kanggotan Lor RT 01, Pleret, Pleret, Bantul",
    wafat_tanggal: "",
    wafat_pukul: "13.00 WIB",
    wafat_tempat: "Dusun Kanggotan Lor",
    pemakaman_tanggal: "",
    pemakaman_pukul: "17.00 WIB",
    pemakaman_lokasi: "Makam Kanggotan Lor",
    keluarga_berduka: "",
  }
}
