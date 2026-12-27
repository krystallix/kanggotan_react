export const SITE_NAME = "RISMA Kanggotan"
export const SITE_DESCRIPTION =
  "RISMA Kanggotan Lor — Remaja Masjid At-Ta'awun. Aktif dalam kegiatan keagamaan, sosial, dan pemberdayaan pemuda di Kanggotan Lor, Yogyakarta."

export const SITE_URL_FALLBACK = "https://kanggotan.site"

export function resolveSiteUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (configured) {
    try {
      const parsed = new URL(configured)
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin
      }
    } catch {
      // Fallback to canonical production domain
    }
  }
  return SITE_URL_FALLBACK
}

export const SITE_URL = resolveSiteUrl()

export async function getSiteUrl(): Promise<string> {
  return resolveSiteUrl()
}
