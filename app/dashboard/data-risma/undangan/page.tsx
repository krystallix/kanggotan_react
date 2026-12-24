import type { Metadata } from "next"
import DokumenRismaManager from "@/components/dashboard/dokumen-risma-manager"

export const metadata: Metadata = {
  title: "Buat Undangan — Data RISMA",
  robots: { index: false, follow: false },
}

export default function UndanganRismaPage() {
  return <DokumenRismaManager jenis="undangan" />
}
