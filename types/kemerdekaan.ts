import { z } from "zod"

export type KemerdekaanEdisi = {
  year: number
  tema: string
  deskripsi: string | null
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  lokasi: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export type KemerdekaanPj = {
  id: number
  year: number
  nama: string
  jabatan: string
  seksi: string
  kontak: string | null
  catatan: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export type KemerdekaanLomba = {
  id: number
  year: number
  kegiatan_id: number | null
  nama: string
  deskripsi: string | null
  kategori_peserta: string
  tanggal: string | null
  jam: string | null
  lokasi: string | null
  pic_nama: string
  pic_kontak: string | null
  sort_order: number
  has_pertandingan: boolean
  created_at: string
  updated_at: string
}

export const kemerdekaanEdisiSchema = z.object({
  year: z.coerce.number().int().min(2018).max(2100),
  tema: z.string().min(1, "Tema wajib diisi").max(160),
  deskripsi: z.string().max(2000).optional().nullable(),
  tanggal_mulai: z.string().optional().nullable(),
  tanggal_selesai: z.string().optional().nullable(),
  lokasi: z.string().max(200).default("Kanggotan Lor"),
  is_published: z.boolean().default(true),
})

export type KemerdekaanEdisiInput = z.infer<typeof kemerdekaanEdisiSchema>

export const kemerdekaanPjSchema = z.object({
  year: z.coerce.number().int().min(2018).max(2100),
  nama: z.string().min(1, "Nama PJ wajib diisi").max(120),
  jabatan: z.string().min(1, "Jabatan / peran wajib diisi").max(120),
  seksi: z.string().max(80).default(""),
  kontak: z.string().max(30).optional().nullable(),
  catatan: z.string().max(500).optional().nullable(),
  sort_order: z.coerce.number().int().min(0).default(0),
})

export type KemerdekaanPjInput = z.infer<typeof kemerdekaanPjSchema>

export const kemerdekaanLombaSchema = z.object({
  year: z.coerce.number().int().min(2018).max(2100),
  nama: z.string().min(1, "Nama lomba wajib diisi").max(150),
  deskripsi: z.string().max(1500).optional().nullable(),
  kategori_peserta: z.string().max(80).default(""),
  tanggal: z.string().optional().nullable(),
  jam: z.string().optional().nullable(),
  lokasi: z.string().max(150).optional().nullable(),
  pic_nama: z.string().min(1, "Nama PJ lomba wajib diisi").max(120),
  pic_kontak: z.string().max(30).optional().nullable(),
  sort_order: z.coerce.number().int().min(0).default(0),
  has_pertandingan: z.boolean().default(false),
})

export type KemerdekaanLombaInput = z.infer<typeof kemerdekaanLombaSchema>
