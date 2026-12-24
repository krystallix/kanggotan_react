import { NextRequest, NextResponse } from "next/server"

const PASARAN_JAWA = ["Legi", "Pahing", "Pon", "Wage", "Kliwon"] as const
const HARI_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const

function fallbackPasaran(y: number, m: number, d: number) {
  const utcDate = new Date(Date.UTC(y, m - 1, d))
  const utcDays = Math.floor(utcDate.getTime() / 86400000)
  const weekday = HARI_ID[utcDate.getUTCDay()]
  const pasaran = PASARAN_JAWA[(((utcDays + 3) % 5) + 5) % 5]
  return { weekday, pasaran, label: `${weekday} ${pasaran}` }
}

export async function GET(request: NextRequest) {
  const dateParam = request.nextUrl.searchParams.get("date") || ""
  const match = dateParam.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    return NextResponse.json(
      { error: "Parameter date harus berformat YYYY-MM-DD" },
      { status: 400 }
    )
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4000)
    const res = await fetch(
      `https://tanggalanjawa.com/api/calendar?year=${year}&month=${month}&day=${day}`,
      {
        signal: controller.signal,
        next: { revalidate: 86400 },
      }
    )
    clearTimeout(timer)

    if (res.ok) {
      const data = (await res.json()) as {
        weekday?: string
        pasaran?: string
      }
      if (data.weekday && data.pasaran) {
        return NextResponse.json({
          date: dateParam,
          weekday: data.weekday,
          pasaran: data.pasaran,
          label: `${data.weekday} ${data.pasaran}`,
          source: "tanggalanjawa",
        })
      }
    }
  } catch {
    // Fallback to deterministic Javanese pasaran calculation
  }

  const fb = fallbackPasaran(year, month, day)
  return NextResponse.json({
    date: dateParam,
    ...fb,
    source: "fallback",
  })
}
