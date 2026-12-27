import { NextRequest, NextResponse } from "next/server"
import { checkRateLimit, getAdminSupabase, getClientIp } from "@/lib/haul/server"
import type { PreviousSenderResult } from "@/types/haul-order"

export const dynamic = "force-dynamic"

/**
 * Pencarian data arsip tahun sebelumnya untuk fitur "Salin Data Tahun Lalu".
 * Hanya mengembalikan nama pengirim, alamat, dan daftar arwah + makam (TANPA nomor HP).
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request)
  const rate = checkRateLimit(`lookup-prev:${ip}`, 30, 60_000)
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak pencarian. Coba lagi sebentar." },
      { status: 429 }
    )
  }

  const q = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 80)
  if (q.length < 2) {
    return NextResponse.json({ results: [] as PreviousSenderResult[] })
  }

  try {
    const admin = getAdminSupabase()
    const { data: senders, error } = await admin
      .schema("db_kanggotan2")
      .from("senders")
      .select("id, name, address, hijri_year, created_at")
      .ilike("name", `%${q}%`)
      .order("hijri_year", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(12)

    if (error || !senders || senders.length === 0) {
      return NextResponse.json({ results: [] as PreviousSenderResult[] })
    }

    const senderIds = senders.map((s) => s.id)
    const { data: arwahs } = await admin
      .schema("db_kanggotan2")
      .from("arwahs")
      .select("sender_id, arwah_name, arwah_address")
      .in("sender_id", senderIds)
      .order("id", { ascending: true })

    const arwahMap = new Map<number, Array<{ name: string; address: string }>>()
    for (const a of arwahs || []) {
      const list = arwahMap.get(a.sender_id) ?? []
      list.push({ name: a.arwah_name, address: a.arwah_address })
      arwahMap.set(a.sender_id, list)
    }

    const results: PreviousSenderResult[] = senders
      .map((s) => {
        const hijriYear =
          Number(s.hijri_year) || new Date(s.created_at).getFullYear() - 579
        return {
          id: s.id,
          hijri_year: hijriYear,
          year: hijriYear,
          sender: s.name,
          address: s.address || "",
          arwahs: arwahMap.get(s.id) ?? [],
        }
      })
      .filter((r) => r.arwahs.length > 0)

    return NextResponse.json({ results })
  } catch (err) {
    console.error("[lookup-previous] error:", err)
    return NextResponse.json(
      { error: "Gagal mencari data tahun lalu" },
      { status: 500 }
    )
  }
}
