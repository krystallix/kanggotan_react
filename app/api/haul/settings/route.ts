import { NextRequest, NextResponse } from "next/server"
import { getHaulSettingsForYear } from "@/lib/haul/server"
import { isRisewiseConfigured } from "@/lib/haul/risewise"
import { isCashBookingOpen, isRegistrationOpen } from "@/types/haul-order"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const yearParam = Number(request.nextUrl.searchParams.get("year"))
  const currentYear = new Date().getFullYear()
  const year =
    Number.isInteger(yearParam) && yearParam >= 2018 && yearParam <= currentYear + 1
      ? yearParam
      : currentYear

  const { settings, fromDb } = await getHaulSettingsForYear(year)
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
