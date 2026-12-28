import { resolveSiteUrl } from "@/lib/site"
import {
  isRisewiseWhatsappConfigured,
  sendRisewiseWhatsapp,
} from "@/lib/haul/risewise"
import {
  formatDateTimeWib,
  formatHijriYear,
  formatRupiah,
  normalizeToHijriYear,
  normalizeWhatsapp,
  type HaulOrder,
  type HaulOrderItem,
} from "@/types/haul-order"

export type HaulOrderWithItems = HaulOrder & { items: HaulOrderItem[] }

export function buildHaulPublicSearchUrl(year: number, senderName: string): string {
  const siteUrl = resolveSiteUrl()
  const search = senderName.trim()
  const query = search
    ? `year=${encodeURIComponent(String(year))}&search=${encodeURIComponent(search)}`
    : `year=${encodeURIComponent(String(year))}`
  return `${siteUrl}/haul-massal?${query}`
}

export function buildHaulOrderReceiptUrl(orderCode: string): string {
  const siteUrl = resolveSiteUrl()
  return `${siteUrl}/haul-massal/pesanan/${encodeURIComponent(orderCode.trim())}`
}

export function formatHaulPaidWhatsappMessage(order: HaulOrderWithItems): string {
  const hijriYear = normalizeToHijriYear(order.hijri_year ?? order.year)
  const hijriLabel = formatHijriYear(hijriYear)
  const paymentMethodLabel =
    order.payment_method === "qris" ? "QRIS Otomatis" : "Tunai via Panitia"

  const orderInfoLines = [
    `• Kode Pesanan: *${order.order_code}*`,
    `• Pengirim: ${order.sender_name.trim()}`,
    ...(order.sender_address?.trim()
      ? [`• Alamat: ${order.sender_address.trim()}`]
      : []),
    `• Jumlah Arwah: ${order.arwah_count} arwah`,
    `• Total Bayar: ${formatRupiah(order.total_amount)}`,
    `• Metode: ${paymentMethodLabel}`,
    `• Waktu Lunas: ${formatDateTimeWib(order.paid_at)}`,
  ]

  const arwahLines = order.items.map((item, idx) => {
    const name = item.arwah_name.trim()
    const address = item.arwah_address?.trim()
    return address ? `${idx + 1}. ${name} (${address})` : `${idx + 1}. ${name}`
  })

  const publicArchiveUrl = buildHaulPublicSearchUrl(hijriYear, order.sender_name)
  const receiptUrl = buildHaulOrderReceiptUrl(order.order_code)

  const divider = "━━━━━━━━━━━━━━"
  const sections = [
    `*KONFIRMASI HAUL MASSAL ${hijriLabel}*\nMasjid At-Ta'awun Kanggotan Lor`,
    `Assalamu'alaikum Wr. Wb.`,
    `Pembayaran pesanan Haul Massal Anda sudah *LUNAS*. Seluruh nama arwah telah resmi masuk ke data Haul Massal ${hijriLabel}.`,
    `${divider}\n*DETAIL PESANAN*\n${divider}\n${orderInfoLines.join("\n")}`,
    ...(arwahLines.length > 0
      ? [
          `${divider}\n*DAFTAR NAMA ARWAH (${arwahLines.length})*\n${divider}\n${arwahLines.join("\n")}`,
        ]
      : []),
    `Cek data di halaman publik:\n${publicArchiveUrl}`,
    `E-Kuitansi pesanan:\n${receiptUrl}`,
    `Jazakumullahu khairan. Semoga amal ibadah dan doa untuk para leluhur diterima Allah SWT.`,
  ]

  return sections.join("\n\n")
}

/**
 * Mengirim notifikasi WhatsApp konfirmasi pesanan Haul Massal.
 * Hanya mengirim jika pesanan sudah berstatus 'paid', sudah dipromosikan ke
 * tabel asli (promoted_sender_id terisi), dan memiliki data arwah.
 */
export async function sendHaulOrderPaidWhatsapp(
  order: HaulOrderWithItems
): Promise<boolean> {
  if (
    order.payment_status !== "paid" ||
    !order.promoted_sender_id ||
    order.items.length === 0
  ) {
    return false
  }

  if (!isRisewiseWhatsappConfigured()) {
    console.warn(
      `[haul/whatsapp] RISEWISE_API_KEY belum dikonfigurasi, melewati notifikasi WA untuk ${order.order_code}`
    )
    return false
  }

  const phone = normalizeWhatsapp(order.sender_phone)
  if (!phone) {
    console.warn(
      `[haul/whatsapp] Nomor WA tidak valid untuk pesanan ${order.order_code}, melewati notifikasi.`
    )
    return false
  }

  const message = formatHaulPaidWhatsappMessage(order)

  try {
    const res = await sendRisewiseWhatsapp({ phone, message })
    console.info(
      `[haul/whatsapp] Notifikasi LUNAS terkirim untuk ${order.order_code} (${res.jid ?? phone}, ${res.durationMs ?? 0}ms)`
    )
    return true
  } catch (err) {
    console.error(
      `[haul/whatsapp] Gagal mengirim notifikasi WA untuk ${order.order_code}:`,
      err
    )
    return false
  }
}
