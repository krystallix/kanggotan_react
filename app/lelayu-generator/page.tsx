import type { Metadata } from "next"
import DokumenRismaManager from "@/components/dashboard/dokumen-risma-manager"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Buat Pawartos Lelayu",
  description:
    "Generator Pawartos Lelayu (berita lelayu / kabar duka cita) online gratis — siap cetak, simpan PDF, export gambar, atau salin teks WhatsApp.",
  alternates: { canonical: `${SITE_URL}/lelayu-generator` },
}

export default function LelayuGeneratorPage() {
  return <DokumenRismaManager jenis="pawartos" publicMode />
}
