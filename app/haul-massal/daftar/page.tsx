import type { Metadata } from "next"
import { Suspense } from "react"
import Layout from "@/components/layout/home-layout"
import DaftarMandiriClient from "@/components/haul/daftar-mandiri-client"
import {
  getActiveHaulHijriYear,
  getHaulSettingsForYear,
} from "@/lib/haul/server"
import { isRisewiseConfigured } from "@/lib/haul/risewise"
import { isCashBookingOpen, isRegistrationOpen } from "@/types/haul-order"
import { SITE_URL } from "@/lib/site"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Daftar Mandiri Haul Massal",
  description:
    "Formulir pendaftaran mandiri nama arwah Haul Massal bulan Sya'ban Masjid At-Ta'awun Kanggotan Lor.",
  alternates: { canonical: `${SITE_URL}/haul-massal/daftar` },
}

export default async function HaulMassalDaftarPage() {
  const hijriYear = await getActiveHaulHijriYear()
  const { settings } = await getHaulSettingsForYear(hijriYear)
  const qrisConfigured = isRisewiseConfigured()
  const regOpen = isRegistrationOpen(settings)
  const qrisOpen = regOpen && settings.allow_qris && qrisConfigured
  const cashOpen = isCashBookingOpen(settings)

  return (
    <Layout>
      <div className="py-10 sm:py-14">
        <Suspense
          fallback={
            <div className="mx-auto max-w-3xl py-16 text-center text-sm text-muted-foreground">
              Memuat formulir pendaftaran...
            </div>
          }
        >
          <DaftarMandiriClient
            settings={settings}
            isRegistrationOpen={regOpen}
            isQrisOpen={qrisOpen}
            isCashOpen={cashOpen}
          />
        </Suspense>
      </div>
    </Layout>
  )
}
