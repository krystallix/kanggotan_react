import { createClient } from "@/lib/supabase/client"
import {
  compactLogChanges,
  type ActivityModule,
} from "@/types/activity-log"

/**
 * Mencatat aktivitas mutasi dari browser client secara non-blocking (fire-and-forget).
 * Tidak pernah melempar error agar tidak mengganggu alur utama pengguna.
 */
export function logActivityClient(params: {
  module: ActivityModule
  action: string
  targetLabel: string
  changes?: Record<string, unknown> | null
}): void {
  void (async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const metaName =
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : ""
      const actorName = metaName || user.email || "Pengurus"

      await supabase
        .schema("db_kanggotan2")
        .from("activity_logs")
        .insert({
          actor_id: user.id,
          actor_name: actorName,
          actor_email: user.email || null,
          module: params.module,
          action: params.action,
          target_label: params.targetLabel.trim().slice(0, 200),
          changes: compactLogChanges(params.changes),
        })
    } catch {
      // Abaikan error logging agar tidak mengganggu fitur utama
    }
  })()
}
