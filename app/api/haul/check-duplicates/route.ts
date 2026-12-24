import { NextRequest, NextResponse } from "next/server"
import { checkRateLimit, getAdminSupabase, getClientIp } from "@/lib/haul/server"

export const dynamic = "force-dynamic"

/**
 * Peringatan lembut duplikat nama arwah di tahun berjalan.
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
    const body = (await request.json()) as { names?: string[]; year?: number }
    const year = Number.isInteger(body.year) ? Number(body.year) : new Date().getFullYear()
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
      .select("arwah_name, arwah_address, sender:senders(name)")
      .gte("created_at", `${year}-01-01`)
      .lt("created_at", `${year + 1}-01-01`)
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
