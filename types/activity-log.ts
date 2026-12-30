export type ActivityModule =
  | "haul"
  | "ramadhan"
  | "kemerdekaan"
  | "kegiatan"
  | "data_risma"
  | "organisasi"
  | "konten"
  | "users"
  | "settings"

export type ActivityLogRow = {
  id: number
  actor_id: string | null
  actor_name: string
  actor_email: string | null
  module: ActivityModule | string
  action: string
  target_label: string
  changes: Record<string, unknown> | null
  created_at: string
}

export const ACTIVITY_MODULE_LABELS: Record<string, string> = {
  haul: "Haul Massal",
  ramadhan: "Ramadhan",
  kemerdekaan: "Kemerdekaan",
  kegiatan: "Kegiatan Umum",
  data_risma: "Data RISMA",
  organisasi: "Organisasi",
  konten: "Publikasi",
  users: "Users",
  settings: "Settings",
}

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  create: "Tambah",
  update: "Ubah",
  delete: "Hapus",
  confirm_cash: "Konfirmasi Tunai",
  paid_webhook: "Lunas (QRIS)",
  cancel: "Batalkan",
  export_pdf: "Export PDF",
  password_change: "Ganti Password",
  prune_logs: "Bersihkan Log",
}

/**
 * Memastikan payload `changes` tetap ringkas (< 1.5 KB) agar ukuran tabel log tidak bengkak.
 */
export function compactLogChanges(
  changes: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!changes) return null
  const out: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(changes)) {
    if (val === undefined) continue
    if (typeof val === "string") {
      out[key] = val.length > 160 ? `${val.slice(0, 157)}...` : val
    } else if (
      typeof val === "number" ||
      typeof val === "boolean" ||
      val === null
    ) {
      out[key] = val
    } else {
      const str = JSON.stringify(val)
      out[key] = str.length > 200 ? `${str.slice(0, 197)}...` : val
    }
  }
  return Object.keys(out).length > 0 ? out : null
}
