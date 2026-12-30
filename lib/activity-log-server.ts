import { getAdminSupabase } from "@/lib/haul/server"
import {
  compactLogChanges,
  type ActivityModule,
} from "@/types/activity-log"

/**
 * Mencatat aktivitas mutasi dari server/API route secara aman (error-safe).
 */
export async function logActivityServer(params: {
  actorId?: string | null
  actorName: string
  actorEmail?: string | null
  module: ActivityModule
  action: string
  targetLabel: string
  changes?: Record<string, unknown> | null
}): Promise<void> {
  try {
    const admin = getAdminSupabase()
    await admin
      .schema("db_kanggotan2")
      .from("activity_logs")
      .insert({
        actor_id: params.actorId ?? null,
        actor_name: params.actorName.trim() || "System",
        actor_email: params.actorEmail ?? null,
        module: params.module,
        action: params.action,
        target_label: params.targetLabel.trim().slice(0, 200),
        changes: compactLogChanges(params.changes),
      })
  } catch (err) {
    console.error("[activity_logs] gagal mencatat log:", err)
  }
}
