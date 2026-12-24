"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

interface QrCanvasProps {
  value: string
  size?: number
  className?: string
  onReadyDownload?: (downloadFn: (filename: string) => void) => void
}

export default function QrCanvas({
  value,
  size = 240,
  className,
  onReadyDownload,
}: QrCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!value || !containerRef.current) return
    let cancelled = false

    import("qr-code-styling").then(({ default: QRCodeStyling }) => {
      if (cancelled || !containerRef.current) return
      containerRef.current.innerHTML = ""

      const qr = new QRCodeStyling({
        width: size,
        height: size,
        type: "canvas",
        data: value,
        margin: 8,
        qrOptions: {
          errorCorrectionLevel: "M",
        },
        dotsOptions: {
          color: "#0f172a",
          type: "rounded",
        },
        cornersSquareOptions: {
          color: "#0f172a",
          type: "extra-rounded",
        },
        cornersDotOptions: {
          color: "#0f172a",
          type: "dot",
        },
        backgroundOptions: {
          color: "#ffffff",
        },
      })

      qr.append(containerRef.current)

      if (onReadyDownload) {
        onReadyDownload((filename: string) => {
          qr.download({ name: filename.replace(/\.png$/i, ""), extension: "png" })
        })
      }
    })

    return () => {
      cancelled = true
    }
  }, [value, size, onReadyDownload])

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-xl bg-white p-1",
        className
      )}
    />
  )
}
