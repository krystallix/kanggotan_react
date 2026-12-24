export type DataRismaRole = "risma" | "pengurus" | "pra"

export type DataRismaTab = DataRismaRole

export type DataRisma = {
  id: number
  nama: string
  rt: string
  roles: DataRismaRole[]
  jabatan: string
  created_at?: string
  updated_at?: string
}

export type DataRismaFormValues = {
  nama: string
  rt: string
  roles: DataRismaRole[]
  jabatan: string
}

export const DATA_RISMA_ROLE_LABELS: Record<DataRismaRole, string> = {
  risma: "RISMA",
  pengurus: "Pengurus",
  pra: "PRA",
}

export const DATA_RISMA_TABS: {
  value: DataRismaTab
  label: string
  title: string
  description: string
  jabatanPlaceholder: string
  emptyText: string
}[] = [
  {
    value: "risma",
    label: "RISMA",
    title: "Data RISMA",
    description: "Seluruh anggota dengan role RISMA (termasuk Pengurus).",
    jabatanPlaceholder: "mis. Ketua, Sekretaris, Sie Humas (opsional)",
    emptyText: "Belum ada data anggota RISMA.",
  },
  {
    value: "pengurus",
    label: "Pengurus",
    title: "Data Pengurus",
    description: "Anggota RISMA yang memiliki role Pengurus.",
    jabatanPlaceholder: "mis. Ketua, Wakil Ketua, Sekretaris, Bendahara",
    emptyText: "Belum ada anggota dengan role Pengurus.",
  },
  {
    value: "pra",
    label: "PRA",
    title: "Data PRA",
    description: "Anggota PRA (terpisah dari RISMA).",
    jabatanPlaceholder: "mis. Koordinator PRA (opsional)",
    emptyText: "Belum ada data anggota PRA.",
  },
]

export const DATA_RISMA_TAB_MAP = Object.fromEntries(
  DATA_RISMA_TABS.map((tab) => [tab.value, tab])
) as Record<DataRismaTab, (typeof DATA_RISMA_TABS)[number]>

/**
 * Normalisasi roles agar selalu konsisten:
 * - 'pra' selalu berdiri sendiri (terpisah dari 'risma'/'pengurus')
 * - 'pengurus' selalu menyertakan 'risma'
 * - urutan kanonik: ['risma', 'pengurus'] atau ['risma'] atau ['pra']
 */
export function normalizeDataRismaRoles(roles: DataRismaRole[]): DataRismaRole[] {
  if (roles.includes("pra")) return ["pra"]
  const set = new Set<DataRismaRole>(roles)
  if (set.has("pengurus")) set.add("risma")
  const ordered: DataRismaRole[] = []
  if (set.has("risma")) ordered.push("risma")
  if (set.has("pengurus")) ordered.push("pengurus")
  return ordered.length > 0 ? ordered : ["risma"]
}
