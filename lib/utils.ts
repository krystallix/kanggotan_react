import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const ALLOWED_URL_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"])

export function sanitizeUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function sanitizeRedirectPath(
  redirectTo: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!redirectTo) return fallback
  const trimmed = redirectTo.trim()
  if (/^\/(?!\/|\\)/.test(trimmed)) {
    return trimmed
  }
  return fallback
}
