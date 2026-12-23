import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"
import {
  getAllLombaIdsForSitemap,
  getAllSponsorsForSitemap,
  getKategoriAll,
} from "@/lib/supabase/queries-server"
import { kategoriYearSegment } from "@/lib/slug"

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/kegiatan`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/tentang-kami`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/haul-massal`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/galeri`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/blog`, changeFrequency: "monthly", priority: 0.4 },
  ]

  const [kategoriList, sponsors, lombaIds] = await Promise.all([
    getKategoriAll(),
    getAllSponsorsForSitemap(),
    getAllLombaIdsForSitemap(),
  ])

  const kategoriById = new Map(kategoriList.map((k) => [k.id, k]))
  const sponsorSegmentSet = new Set<string>()
  const sponsorRoutes: MetadataRoute.Sitemap = []

  for (const s of sponsors) {
    const kategori = kategoriById.get(s.kategori_id)
    if (!kategori) continue
    const segment = kategoriYearSegment(kategori.name, s.year)
    if (!sponsorSegmentSet.has(segment)) {
      sponsorSegmentSet.add(segment)
      sponsorRoutes.push({
        url: `${base}/sponsors/${segment}`,
        changeFrequency: "weekly",
        priority: 0.7,
      })
    }
    sponsorRoutes.push({
      url: `${base}/sponsor/${segment}/${s.id}`,
      changeFrequency: "monthly",
      priority: 0.6,
    })
  }

  const lombaRoutes: MetadataRoute.Sitemap = lombaIds.map((id) => ({
    url: `${base}/kegiatan/lomba/${id}`,
    changeFrequency: "daily",
    priority: 0.8,
  }))

  return [...staticRoutes, ...lombaRoutes, ...sponsorRoutes]
}
