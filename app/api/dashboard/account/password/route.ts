import { NextRequest, NextResponse } from "next/server"
import { requireDashboardUser } from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  try {
    const body = (await request.json()) as { password?: string }
    const password = typeof body.password === "string" ? body.password : ""

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Kata sandi baru minimal 8 karakter." },
        { status: 400 }
      )
    }

    const { error } = await auth.admin.auth.admin.updateUserById(auth.user.id, {
      password,
    })

    if (error) {
      return NextResponse.json(
        { error: error.message || "Gagal memperbarui kata sandi." },
        { status: 400 }
      )
    }

    await logActivityServer({
      actorId: auth.user.id,
      actorName: auth.displayName,
      actorEmail: auth.user.email,
      module: "settings",
      action: "password_change",
      targetLabel: auth.user.email || auth.displayName,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengubah kata sandi.",
      },
      { status: 500 }
    )
  }
}
