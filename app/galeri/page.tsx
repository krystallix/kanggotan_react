import type { Metadata } from "next"
import Layout from "@/components/layout/home-layout"
import { FadeIn } from "@/components/motion"
import { getGaleriPublished } from "@/lib/supabase/queries-server"
import {
  extractGoogleDriveFolderId,
  getGoogleDriveFolderViewUrl,
  resolveGalleryImageUrl,
} from "@/lib/google-drive"
import { getGoogleDriveFolderImages } from "@/lib/google-drive-server"
import {
  GaleriClient,
  type ResolvedGaleriEntry,
} from "@/components/galeri/galeri-client"
import { SITE_URL } from "@/lib/site"

export const revalidate = 120

export const metadata: Metadata = {
  title: "Galeri Dokumentasi",
  description: "Dokumentasi foto kegiatan RISMA Kanggotan Lor Masjid At-Ta'awun.",
  alternates: { canonical: `${SITE_URL}/galeri` },
}

export default async function GaleriPage() {
  const galeriList = await getGaleriPublished()

  const resolvedItems: ResolvedGaleriEntry[] = await Promise.all(
    galeriList.map(async (item) => {
      const folderId = extractGoogleDriveFolderId(item.image_url)
      if (folderId) {
        const { files } = await getGoogleDriveFolderImages(folderId)
        return {
          id: item.id,
          judul: item.judul,
          deskripsi: item.deskripsi,
          kategori: item.kategori,
          tanggal: item.tanggal,
          kind: "drive-album",
          coverUrl: files[0]?.thumbUrl ?? null,
          fullUrl: files[0]?.fullUrl ?? null,
          driveFolderUrl: getGoogleDriveFolderViewUrl(folderId),
          photos: files,
        }
      }

      return {
        id: item.id,
        judul: item.judul,
        deskripsi: item.deskripsi,
        kategori: item.kategori,
        tanggal: item.tanggal,
        kind: "photo",
        coverUrl: resolveGalleryImageUrl(item.image_url, 1000),
        fullUrl: resolveGalleryImageUrl(item.image_url, 2000),
        driveFolderUrl: null,
        photos: [],
      }
    })
  )

  return (
    <Layout>
      <div className="py-12 sm:py-16">
        <FadeIn className="mb-10 border-b border-border pb-6">
          <h1 className="text-4xl font-extrabold tracking-[-0.025em] text-foreground sm:text-5xl">
            Galeri dokumentasi
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-muted-foreground">
            Arsip foto kegiatan keagamaan, sosial, dan kepemudaan RISMA Kanggotan Lor.
          </p>
        </FadeIn>

        <GaleriClient items={resolvedItems} />
      </div>
    </Layout>
  )
}
