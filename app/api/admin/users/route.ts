import { NextResponse } from "next/server"
import { createClient as createAdminClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { logActivityServer } from "@/lib/activity-log-server"

const ALLOWED_ROLES = new Set([
  "superadmin",
  "admin",
  "panitia_haul",
  "panitia_kegiatan",
  "editor",
])

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server")
  }
  return createAdminClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

async function requireSuperAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }

  const admin = getAdminSupabase()
  const { data: roleRow, error } = await admin
    .schema("db_kanggotan2")
    .from("user_roles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle()

  if (error) {
    return {
      error: NextResponse.json(
        { error: "Tabel db_kanggotan2.user_roles belum tersedia" },
        { status: 500 }
      ),
    }
  }

  if (!roleRow || !roleRow.is_active || roleRow.role !== "superadmin") {
    return {
      error: NextResponse.json({ error: "Forbidden: khusus Superadmin" }, { status: 403 }),
    }
  }

  return { user, admin }
}

// GET: Hanya list user yang terdaftar di project db_kanggotan2 (bukan seluruh auth.users)
export async function GET() {
  const check = await requireSuperAdmin()
  if (check.error) return check.error

  try {
    const { data, error } = await check.admin
      .schema("db_kanggotan2")
      .from("user_roles")
      .select("user_id, email, full_name, role, is_active, created_at, updated_at")
      .order("created_at", { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const users = (data || []).map((row) => ({
      id: row.user_id,
      email: row.email,
      full_name: row.full_name,
      role: row.role,
      is_active: row.is_active,
      created_at: row.created_at,
    }))

    return NextResponse.json({ users })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    )
  }
}

// POST: Tambah user ke db_kanggotan2.user_roles (jika email belum ada di auth.users, otomatis dibuatkan)
export async function POST(request: Request) {
  const check = await requireSuperAdmin()
  if (check.error) return check.error

  try {
    const body = (await request.json()) as {
      email?: string
      password?: string
      full_name?: string
      role?: string
    }

    const email = body.email?.trim().toLowerCase() || ""
    const password = body.password || ""
    const fullName = body.full_name?.trim() || ""
    const role = body.role && ALLOWED_ROLES.has(body.role) ? body.role : "admin"

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 })
    }

    // Cek apakah email sudah ada di auth.users (multi-project friendly)
    const { data: existingList } = await check.admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    })
    const existingUser = (existingList?.users || []).find(
      (u) => u.email?.toLowerCase() === email
    )

    let targetUserId: string
    if (existingUser) {
      targetUserId = existingUser.id
    } else {
      if (password.length < 8) {
        return NextResponse.json(
          { error: "Akun baru wajib kata sandi minimal 8 karakter" },
          { status: 400 }
        )
      }
      const { data: created, error: createErr } = await check.admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      })
      if (createErr || !created.user) {
        return NextResponse.json(
          { error: createErr?.message || "Gagal membuat akun" },
          { status: 400 }
        )
      }
      targetUserId = created.user.id
    }

    const { error: upsertErr } = await check.admin
      .schema("db_kanggotan2")
      .from("user_roles")
      .upsert(
        {
          user_id: targetUserId,
          email,
          full_name: fullName || existingUser?.user_metadata?.full_name || "",
          role,
          is_active: true,
        },
        { onConflict: "user_id" }
      )

    if (upsertErr) {
      return NextResponse.json({ error: upsertErr.message }, { status: 400 })
    }

    await logActivityServer({
      actorId: check.user.id,
      actorName: check.user.email || "Superadmin",
      actorEmail: check.user.email,
      module: "users",
      action: "create",
      targetLabel: `${fullName || email} (${role})`,
      changes: { email, role, linked_existing: Boolean(existingUser) },
    })

    return NextResponse.json({
      success: true,
      id: targetUserId,
      linkedExisting: Boolean(existingUser),
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    )
  }
}

// PATCH: Ubah role, nama, atau status aktif di db_kanggotan2.user_roles
export async function PATCH(request: Request) {
  const check = await requireSuperAdmin()
  if (check.error) return check.error

  try {
    const body = (await request.json()) as {
      id?: string
      role?: string
      full_name?: string
      is_active?: boolean
      password?: string
    }

    if (!body.id) {
      return NextResponse.json({ error: "User ID wajib diisi" }, { status: 400 })
    }

    if (typeof body.password === "string" && body.password.length > 0) {
      if (body.password.length < 8) {
        return NextResponse.json(
          { error: "Kata sandi minimal 8 karakter" },
          { status: 400 }
        )
      }
      const { error: pwErr } = await check.admin.auth.admin.updateUserById(
        body.id,
        { password: body.password }
      )
      if (pwErr) {
        return NextResponse.json({ error: pwErr.message }, { status: 400 })
      }
    }

    const updates: Record<string, unknown> = {}
    if (body.role && ALLOWED_ROLES.has(body.role)) updates.role = body.role
    if (body.full_name !== undefined) updates.full_name = body.full_name.trim()
    if (body.is_active !== undefined) updates.is_active = body.is_active

    if (Object.keys(updates).length > 0) {
      const { error } = await check.admin
        .schema("db_kanggotan2")
        .from("user_roles")
        .update(updates)
        .eq("user_id", body.id)

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
    }

    await logActivityServer({
      actorId: check.user.id,
      actorName: check.user.email || "Superadmin",
      actorEmail: check.user.email,
      module: "users",
      action: "update",
      targetLabel: body.id,
      changes: {
        ...(body.role ? { role: body.role } : {}),
        ...(body.is_active !== undefined ? { is_active: body.is_active } : {}),
        ...(body.password ? { password_reset: true } : {}),
      },
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    )
  }
}

// DELETE: Hanya hapus akses dari db_kanggotan2.user_roles (TIDAK menghapus auth.users agar project lain tetap aman!)
export async function DELETE(request: Request) {
  const check = await requireSuperAdmin()
  if (check.error) return check.error

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json({ error: "User ID wajib diisi" }, { status: 400 })
    }
    if (id === check.user.id) {
      return NextResponse.json(
        { error: "Tidak dapat menghapus akses akun sendiri" },
        { status: 400 }
      )
    }

    const { error } = await check.admin
      .schema("db_kanggotan2")
      .from("user_roles")
      .delete()
      .eq("user_id", id)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    await logActivityServer({
      actorId: check.user.id,
      actorName: check.user.email || "Superadmin",
      actorEmail: check.user.email,
      module: "users",
      action: "delete",
      targetLabel: id,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    )
  }
}
