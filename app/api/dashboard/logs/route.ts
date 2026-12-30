import { NextRequest, NextResponse } from "next/server"
import {
  requireDashboardUser,
  requireSuperAdminUser,
} from "@/lib/haul/server"
import { logActivityServer } from "@/lib/activity-log-server"
import type { ActivityLogRow } from "@/types/activity-log"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const auth = await requireDashboardUser()
  if (auth.error) return auth.error

  const sp = request.nextUrl.searchParams
  const moduleFilter = (sp.get("module") || "all").trim()
  const q = (sp.get("q") || "").trim()
  const parsedPage = Number(sp.get("page"))
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1
  const pageSize = 50
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  try {
    let query = auth.admin
      .schema("db_kanggotan2")
      .from("activity_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })

    if (moduleFilter && moduleFilter !== "all") {
      query = query.eq("module", moduleFilter)
    }

    if (q) {
      query = query.or(
        `actor_name.ilike.%${q}%,target_label.ilike.%${q}%,action.ilike.%${q}%`
      )
    }

    const { data, count, error } = await query.range(from, to)

    if (error) {
      return NextResponse.json({
        logs: [] as ActivityLogRow[],
        total: 0,
        page,
        pageSize,
        dbMissing: true,
        error: error.message,
        isSuperAdmin: auth.isSuperAdmin,
      })
    }

    return NextResponse.json({
      logs: (data || []) as ActivityLogRow[],
      total: count ?? 0,
      page,
      pageSize,
      dbMissing: false,
      isSuperAdmin: auth.isSuperAdmin,
    })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memuat log aktivitas.",
      },
      { status: 500 }
    )
  }
}

/**
 * Pembersihan manual (Superadmin): jalankan prune_activity_logs(90, 5000).
 */
export async function POST() {
  const auth = await requireSuperAdminUser()
  if (auth.error) return auth.error

  try {
    const { data, error } = await auth.admin.rpc("prune_activity_logs", {
      p_max_days: 90,
      p_max_rows: 5000,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const deletedCount = Number(data ?? 0)
    await logActivityServer({
      actorId: auth.user.id,
      actorName: auth.displayName,
      actorEmail: auth.user.email,
      module: "settings",
      action: "prune_logs",
      targetLabel: `Bersihkan log (${deletedCount} dihapus)`,
      changes: { deleted_count: deletedCount },
    })

    return NextResponse.json({ success: true, deletedCount })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal membersihkan log lama.",
      },
      { status: 500 }
    )
  }
}
