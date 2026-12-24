export type DataRismaKategori = "pra" | "risma" | "pengurus"

export type DataRisma = {
  id: number
  kategori: DataRismaKategori
  nama: string
  rt: string
  role: string
  created_at?: string
  updated_at?: string
}

export type DataRismaFormValues = {
  kategori: DataRismaKategori
  nama: string
  rt: string
  role: string
}

export const DATA_RISMA_KATEGORI_LIST: { value: DataRismaKategori; label: string }[] = [
  { value: "pra", label: "PRA" },
  { value: "risma", label: "RISMA" },
  { value: "pengurus", label: "Pengurus" },
]

export const DATA_RISMA_META: Record<
  DataRismaKategori,
  {
    label: string
    title: string
    description: string
    rolePlaceholder: string
    emptyText: string
  }
> = {
  pra: {
    label: "PRA",
    title: "Data PRA",
    description: "Kelola data anggota PRA berdasarkan Nama, RT, dan Role.",
    rolePlaceholder: "mis. Anggota, Koordinator PRA",
    emptyText: "Belum ada data anggota PRA.",
  },
  risma: {
    label: "RISMA",
    title: "Data RISMA",
    description: "Kelola data anggota RISMA berdasarkan Nama, RT, dan Role.",
    rolePlaceholder: "mis. Anggota, Seksi Humas, Seksi Perlengkapan",
    emptyText: "Belum ada data anggota RISMA.",
  },
  pengurus: {
    label: "Pengurus",
    title: "Data Pengurus",
    description: "Kelola data pengurus RISMA berdasarkan Nama, RT, dan Role.",
    rolePlaceholder: "mis. Ketua, Wakil Ketua, Sekretaris, Bendahara",
    emptyText: "Belum ada data pengurus.",
  },
}
