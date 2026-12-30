"use client"

import { cn, sanitizeRedirectPath } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const unauthorizedParam = searchParams.get("error") === "unauthorized"

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = createClient()
    setIsLoading(true)
    setError(null)

    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
      if (authError || !authData.user) {
        setError("Email atau kata sandi tidak valid. Silakan periksa kembali.")
        return
      }

      // Pastikan akun terdaftar & aktif di whitelist project db_kanggotan2.user_roles
      const { data: roleRow } = await supabase
        .schema("db_kanggotan2")
        .from("user_roles")
        .select("is_active")
        .eq("user_id", authData.user.id)
        .maybeSingle()

      if (!roleRow || !roleRow.is_active) {
        await supabase.auth.signOut()
        setError(
          roleRow && !roleRow.is_active
            ? "Akun pengurus Anda sedang dinonaktifkan."
            : "Akun ini tidak memiliki akses ke dashboard RISMA Kanggotan."
        )
        return
      }

      const target = sanitizeRedirectPath(searchParams.get("redirectTo"), "/dashboard")
      router.push(target)
      router.refresh()
    } catch {
      setError("Gagal terhubung ke server. Silakan coba beberapa saat lagi.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form
      className={cn("flex flex-col gap-6", className)}
      {...props}
      onSubmit={handleLogin}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1.5 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Masuk ke Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Masukkan akun pengurus RISMA Kanggotan Lor
          </p>
        </div>

        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@contoh.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="password">Kata Sandi</FieldLabel>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>

        {(error || unauthorizedParam) && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
            {error || "Akun Anda tidak memiliki akses ke dashboard RISMA Kanggotan."}
          </p>
        )}

        <Field>
          <Button
            type="submit"
            className="w-full rounded-xl active:scale-[0.98]"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Memproses...
              </>
            ) : (
              "Masuk"
            )}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  )
}
