import { z } from "zod"
import { arwahSchema, haulFormSchema } from "@/types/haul"

export type HaulPaymentMethod = "qris" | "cash_panitia"

export type HaulPaymentStatus = "pending" | "paid" | "expired" | "cancelled"

export type QrisAmountStrategy =
  | "smart_plus"
  | "random_plus"
  | "smart_minus"
  | "random_minus"
  | "exact"

export const MIN_HAUL_HIJRI_YEAR = 1439
export const MAX_HAUL_HIJRI_YEAR = 1600

/**
 * Menghitung tahun Hijriah berjalan berdasarkan kalender Umm al-Qura (WIB).
 */
export function getCurrentHijriYear(now = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).formatToParts(now)
    const yearStr = parts.find((p) => p.type === "year")?.value
    const parsed = Number(yearStr)
    if (Number.isInteger(parsed) && parsed >= 1400 && parsed <= 1600) {
      return parsed
    }
  } catch {
    // Fallback deterministik jika Intl islamic calendar tidak tersedia
  }
  return now.getFullYear() - 579
}

/**
 * Menormalisasi parameter tahun (baik Hijriah 1439..1600 maupun legacy Masehi >= 2000)
 * menjadi angka tahun Hijriah yang valid.
 */
export function normalizeToHijriYear(
  raw: number | string | null | undefined,
  fallback = getCurrentHijriYear()
): number {
  const num = Number(raw)
  if (!Number.isInteger(num)) return fallback
  if (num >= 1400 && num <= MAX_HAUL_HIJRI_YEAR) return num
  if (num >= 2000 && num <= 2100) return num - 579
  return fallback
}

export function formatHijriYear(hijriYear: number): string {
  return `${hijriYear} H`
}

export type HaulSettings = {
  hijri_year: number
  year?: number | null
  display_label?: string
  price_per_arwah: number
  is_open: boolean
  open_at: string | null
  close_at: string | null
  allow_qris: boolean
  allow_cash_booking: boolean
  qris_expiry_minutes: number
  cash_deadline_at: string | null
  max_pending_cash_per_phone: number
  qris_amount_strategy: QrisAmountStrategy
  panitia_whatsapp: string
  announcement: string
  created_at?: string
  updated_at?: string
}

export type HaulOrderItem = {
  id: number
  order_id: number
  arwah_name: string
  arwah_address: string
  sort_order: number
}

export type HaulOrder = {
  id: number
  order_code: string
  hijri_year: number
  year?: number | null
  sender_name: string
  sender_address: string
  sender_phone: string
  arwah_count: number
  price_per_arwah: number
  subtotal: number
  unique_code: number
  total_amount: number
  payment_method: HaulPaymentMethod
  payment_status: HaulPaymentStatus
  needs_manual_review: boolean
  gateway_trx_id: string | null
  gateway_dynamic_qris: string | null
  gateway_payer_name: string | null
  gateway_mutation_id: string | null
  expires_at: string
  paid_at: string | null
  verified_by: string | null
  promoted_sender_id: number | null
  created_at: string
  updated_at: string
  items?: HaulOrderItem[]
}

export type HaulOrderPublicSummary = {
  order_code: string
  hijri_year: number
  year?: number | null
  sender_name: string
  sender_address: string
  sender_phone_masked: string
  arwah_count: number
  subtotal: number
  unique_code: number
  total_amount: number
  payment_method: HaulPaymentMethod
  payment_status: HaulPaymentStatus
  needs_manual_review: boolean
  expires_at: string
  paid_at: string | null
  created_at: string
}

export type HaulOrderPublicDetail = HaulOrderPublicSummary & {
  price_per_arwah: number
  gateway_dynamic_qris: string | null
  gateway_payer_name: string | null
  promoted_sender_id: number | null
  items: Array<{
    id: number
    arwah_name: string
    arwah_address: string
    sort_order: number
  }>
  panitia_whatsapp: string
  allow_switch_to_qris: boolean
}

export type PreviousSenderResult = {
  id: number
  hijri_year: number
  year: number
  sender: string
  address: string
  arwahs: Array<{
    name: string
    address: string
  }>
}

export function buildDefaultHaulSettings(
  hijriYear = getCurrentHijriYear()
): HaulSettings {
  const normalizedHijri = normalizeToHijriYear(hijriYear)
  return {
    hijri_year: normalizedHijri,
    year: new Date().getFullYear(),
    display_label: formatHijriYear(normalizedHijri),
    price_per_arwah: 5000,
    is_open: false,
    open_at: null,
    close_at: null,
    allow_qris: true,
    allow_cash_booking: true,
    qris_expiry_minutes: 30,
    cash_deadline_at: null,
    max_pending_cash_per_phone: 2,
    qris_amount_strategy: "smart_plus",
    panitia_whatsapp: "6281247759998",
    announcement:
      "Biaya Rp 5.000 per arwah digunakan untuk konsumsi para hafidz pembaca Al-Qur'an 30 juz dan operasional Haul Massal Masjid At-Ta'awun Kanggotan Lor.",
  }
}

/**
 * Normalizes Indonesian phone inputs ("0812...", "+62812...", "62812...", "812...")
 * to canonical "628..." digits. Returns empty string if invalid.
 */
export function normalizeWhatsapp(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("62")) {
    return digits.length >= 10 && digits.length <= 16 ? digits : ""
  }
  if (digits.startsWith("0")) {
    const normalized = `62${digits.slice(1)}`
    return normalized.length >= 10 && normalized.length <= 16 ? normalized : ""
  }
  if (digits.startsWith("8")) {
    const normalized = `62${digits}`
    return normalized.length >= 10 && normalized.length <= 16 ? normalized : ""
  }
  return ""
}

export function maskWhatsapp(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return "-"
  const display = digits.startsWith("62") ? `0${digits.slice(2)}` : digits
  if (display.length <= 6) return `${display.slice(0, 2)}****`
  return `${display.slice(0, 4)}****${display.slice(-3)}`
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString("id-ID")}`
}

export function formatDateTimeWib(iso: string | null | undefined): string {
  if (!iso) return "-"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "-"
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(d) + " WIB"
  )
}

export function isRegistrationOpen(settings: HaulSettings, now = new Date()): boolean {
  if (!settings.is_open) return false
  if (settings.open_at && now < new Date(settings.open_at)) return false
  if (settings.close_at && now > new Date(settings.close_at)) return false
  return true
}

export function isCashBookingOpen(settings: HaulSettings, now = new Date()): boolean {
  if (!isRegistrationOpen(settings, now)) return false
  if (!settings.allow_cash_booking) return false
  if (settings.cash_deadline_at && now >= new Date(settings.cash_deadline_at)) {
    return false
  }
  return true
}

export const createHaulOrderSchema = haulFormSchema.extend({
  senderPhone: z
    .string()
    .min(9, "Nomor WhatsApp wajib diisi")
    .refine((val) => normalizeWhatsapp(val).length >= 10, {
      message: "Format nomor WhatsApp tidak valid (contoh: 081234567890)",
    }),
  paymentMethod: z.enum(["qris", "cash_panitia"]),
  arwahs: z
    .array(arwahSchema)
    .min(1, "Minimal harus ada 1 nama arwah")
    .max(50, "Maksimal 50 nama arwah dalam 1 pesanan"),
})

export type CreateHaulOrderInput = z.infer<typeof createHaulOrderSchema>

export const haulSettingsUpdateSchema = z.object({
  hijri_year: z.number().int().min(1400).max(1600),
  display_label: z.string().max(60).optional(),
  price_per_arwah: z.number().int().min(0).max(1_000_000),
  is_open: z.boolean(),
  open_at: z.string().nullable().optional(),
  close_at: z.string().nullable().optional(),
  allow_qris: z.boolean(),
  allow_cash_booking: z.boolean(),
  qris_expiry_minutes: z.number().int().min(5).max(1440),
  cash_deadline_at: z.string().nullable().optional(),
  max_pending_cash_per_phone: z.number().int().min(1).max(20),
  qris_amount_strategy: z.enum([
    "smart_plus",
    "random_plus",
    "smart_minus",
    "random_minus",
    "exact",
  ]),
  panitia_whatsapp: z.string().min(8).max(25),
  announcement: z.string().max(1000),
})

export type HaulSettingsUpdateInput = z.infer<typeof haulSettingsUpdateSchema>

export const RECENT_ORDERS_STORAGE_KEY = "haul_recent_orders_v1"
export const DRAFT_STORAGE_KEY = "haul_mandiri_draft_v1"
