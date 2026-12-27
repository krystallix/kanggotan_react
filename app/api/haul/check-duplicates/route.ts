import { NextRequest, NextResponse } from "next/server"
import {
  checkRateLimit,
  getActiveHaulHijriYear,
  getAdminSupabase,
  getClientIp,
} from "@/lib/haul/server"
import { normalizeToHijriYear } from "@/types/haul-order"

export const dynamic = "force-dynamic"

/**
 * Peringatan lembut duplikat nama arwah pada periode Hijriah berjalan.
 * Tetap memperbolehkan pendaftaran (dalam tradisi haul, 1 almarhum boleh
 * didoakan oleh lebih dari 1 anggota keluarga).
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request)
  const rate = checkRateLimit(`check-dup:${ip}`, 20, 60_000)
  if (!rate.allowed) {
    return NextResponse.json({ duplicates: [] })
  }

  try {
    const body = (await request.json()) as {
      names?: string[]
      hijriYear?: number
      year?: number
    }
    const rawYear = body.hijriYear ?? body.year
    const hijriYear =
      rawYear != null
        ? normalizeToHijriYear(rawYear)
        : await getActiveHaulHijriYear()
    const rawNames = Array.isArray(body.names)
      ? body.names
          .map((n) => String(n || "").trim())
          .filter((n) => n.length >= 3)
          .slice(0, 50)
      : []

    if (rawNames.length === 0) {
      return NextResponse.json({ duplicates: [] })
    }

    const admin = getAdminSupabase()
    const { data, error } = await admin
      .schema("db_kanggotan2")
      .from("arwahs")
      .select("arwah_name, arwah_address, sender:senders!inner(name, hijri_year)")
      .eq("senders.hijri_year", hijriYear)
      .in("arwah_name", rawNames)
      .limit(20)

    if (error || !data) {
      return NextResponse.json({ duplicates: [] })
    }

    const seen = new Set<string>()
    const duplicates: Array<{
      arwahName: string
      arwahAddress: string
      senderName: string
    }> = []

    for (const row of data as unknown as Array<{
      arwah_name: string
      arwah_address: string
      sender: { name: string } | Array<{ name: string }> | null
    }>) {
      const key = row.arwah_name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      const senderObj = Array.isArray(row.sender) ? row.sender[0] : row.sender
      duplicates.push({
        arwahName: row.arwah_name,
        arwahAddress: row.arwah_address || "",
        senderName: senderObj?.name || "Pengirim lain",
      })
    }

    return NextResponse.json({ duplicates })
  } catch {
    return NextResponse.json({ duplicates: [] })
  }
}
