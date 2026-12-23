"use client"

import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Global error:", error)
  }, [error])

  return (
    <html lang="id">
      <body className="flex min-h-dvh items-center justify-center bg-[#f9f9f7] px-4 text-[#1c1c1a] antialiased">
        <div className="w-full max-w-md rounded-3xl border border-black/10 bg-white p-8 text-center shadow-lg">
          <h1 className="text-xl font-extrabold tracking-tight">
            Aplikasi mengalami kendala
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-black/60">
            Silakan muat ulang halaman untuk mencoba kembali.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#156f53] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Muat ulang
          </button>
        </div>
      </body>
    </html>
  )
}
