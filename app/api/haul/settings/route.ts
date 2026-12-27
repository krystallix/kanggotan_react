import { NextRequest, NextResponse } from "next/server"
import {
  getActiveHaulHijriYear,
  getHaulSettingsForYear,
} from "@/lib/haul/server"
import { isRisewiseConfigured } from "@/lib/haul/risewise"
import {
  isCashBookingOpen,
  isRegistrationOpen,
  normalizeToHijriYear,
} from "@/types/haul-order"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const rawYear = sp.get("hijri") ?? sp.get("year")
  const hijriYear = rawYear
    ? normalizeToHijriYear(rawYear)
    : await getActiveHaulHijriYear()

  const { settings, fromDb } = await getHaulSettingsForYear(hijriYear)
  const qrisConfigured = isRisewiseConfigured()
  const open = isRegistrationOpen(settings)
  const cashOpen = isCashBookingOpen(settings)
  const qrisOpen = open && settings.allow_qris && qrisConfigured

  return NextResponse.json({
    settings,
    fromDb,
    status: {
      isRegistrationOpen: open,
      isQrisOpen: qrisOpen,
      isCashOpen: cashOpen,
      isQrisConfigured: qrisConfigured,
    },
  })
}
