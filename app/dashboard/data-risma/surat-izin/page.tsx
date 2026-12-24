import type { Metadata } from "next"
import DokumenRismaManager from "@/components/dashboard/dokumen-risma-manager"

export const metadata: Metadata = {
  title: "Buat Surat Izin — Data RISMA",
  robots: { index: false, follow: false },
}

export default function SuratIzinRismaPage() {
  return <DokumenRismaManager jenis="surat_izin" />
}
