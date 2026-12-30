"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertCircle,
  Camera,
  ImageUp,
  Loader2,
  RefreshCw,
} from "lucide-react"

interface QrScannerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (rawValue: string) => void
}

export function extractHaulOrderCode(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const match = trimmed.toUpperCase().match(/HL\d{2}-[A-Z0-9]{4,8}/)
  return match ? match[0] : null
}

export default function QrScannerDialog({
  open,
  onOpenChange,
  onDetected,
}: QrScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastScanRef = useRef<number>(0)
  const handledRef = useRef<boolean>(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [cameraState, setCameraState] = useState<
    "idle" | "starting" | "active" | "error"
  >("idle")
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [decodingImage, setDecodingImage] = useState(false)

  const stopCamera = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const startCamera = useCallback(async () => {
    stopCamera()
    handledRef.current = false
    setCameraError(null)
    setCameraState("starting")

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraState("error")
      setCameraError(
        "Browser ini tidak mendukung akses kamera langsung. Gunakan tombol Scan dari Gambar di bawah."
      )
      return
    }

    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
      } catch {
        // Fallback untuk perangkat tanpa kamera belakang (laptop/webcam)
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        })
      }

      streamRef.current = stream
      const video = videoRef.current
      if (!video) {
        stopCamera()
        return
      }

      video.srcObject = stream
      video.setAttribute("playsinline", "true")
      await video.play()
      setCameraState("active")

      const scanFrame = (timestamp: number) => {
        if (handledRef.current || !streamRef.current) return

        if (timestamp - lastScanRef.current >= 140) {
          lastScanRef.current = timestamp
          const v = videoRef.current
          const canvas = canvasRef.current
          if (v && canvas && v.readyState === v.HAVE_ENOUGH_DATA) {
            const width = v.videoWidth
            const height = v.videoHeight
            if (width > 0 && height > 0) {
              // Skala maksimal 720px agar decoding cepat di HP
              const scale = Math.min(1, 720 / Math.max(width, height))
              const cw = Math.floor(width * scale)
              const ch = Math.floor(height * scale)
              if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw
                canvas.height = ch
              }
              const ctx = canvas.getContext("2d", { willReadFrequently: true })
              if (ctx) {
                ctx.drawImage(v, 0, 0, cw, ch)
                const imgData = ctx.getImageData(0, 0, cw, ch)
                const code = jsQR(imgData.data, cw, ch, {
                  inversionAttempts: "dontInvert",
                })
                if (code?.data) {
                  handledRef.current = true
                  stopCamera()
                  onDetected(code.data)
                  return
                }
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(scanFrame)
      }

      rafRef.current = requestAnimationFrame(scanFrame)
    } catch (err) {
      stopCamera()
      setCameraState("error")
      if (err instanceof Error && err.name === "NotAllowedError") {
        setCameraError(
          "Izin kamera ditolak. Aktifkan izin kamera di browser atau gunakan Scan dari Gambar."
        )
      } else if (err instanceof Error && err.name === "NotFoundError") {
        setCameraError(
          "Kamera tidak ditemukan pada perangkat ini. Gunakan Scan dari Gambar."
        )
      } else {
        setCameraError(
          err instanceof Error
            ? err.message
            : "Gagal membuka kamera. Pastikan halaman dibuka melalui HTTPS."
        )
      }
    }
  }, [onDetected, stopCamera])

  useEffect(() => {
    if (!open) {
      stopCamera()
      return
    }
    const timer = setTimeout(() => {
      void startCamera()
    }, 80)
    return () => {
      clearTimeout(timer)
      stopCamera()
    }
  }, [open, startCamera, stopCamera])

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setDecodingImage(true)
    setCameraError(null)
    try {
      const objectUrl = URL.createObjectURL(file)
      try {
        const img = new Image()
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error("Gagal memuat file gambar."))
          img.src = objectUrl
        })

        const canvas = canvasRef.current || document.createElement("canvas")
        const maxDim = 1200
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.max(1, Math.floor(img.width * scale))
        const h = Math.max(1, Math.floor(img.height * scale))
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d", { willReadFrequently: true })
        if (!ctx) throw new Error("Canvas tidak tersedia.")

        ctx.drawImage(img, 0, 0, w, h)
        const imgData = ctx.getImageData(0, 0, w, h)
        const code = jsQR(imgData.data, w, h, {
          inversionAttempts: "attemptBoth",
        })

        if (!code?.data) {
          setCameraError(
            "QR Code tidak terbaca pada gambar tersebut. Coba gambar yang lebih jelas."
          )
          return
        }

        handledRef.current = true
        stopCamera()
        onDetected(code.data)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    } catch (err) {
      setCameraError(
        err instanceof Error ? err.message : "Gagal memindai QR dari gambar."
      )
    } finally {
      setDecodingImage(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="size-4 text-primary" />
            Scan QR Pesanan Haul
          </DialogTitle>
          <DialogDescription>
            Arahkan kamera ke QR Kartu Booking warga untuk langsung membuka dan mengonfirmasi pesanan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Viewport Kamera */}
          <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Frame Panduan Scan */}
            {cameraState === "active" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative size-56 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                  <span className="absolute -top-0.5 -left-0.5 h-6 w-6 rounded-tl-xl border-t-4 border-l-4 border-emerald-400" />
                  <span className="absolute -top-0.5 -right-0.5 h-6 w-6 rounded-tr-xl border-t-4 border-r-4 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-emerald-400" />
                </div>
              </div>
            )}

            {cameraState === "starting" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-xs text-white">
                <Loader2 className="size-6 animate-spin" />
                <span>Membuka kamera...</span>
              </div>
            )}

            {cameraState === "error" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-secondary/95 p-5 text-center text-xs text-muted-foreground">
                <AlertCircle className="size-7 text-rose-500" />
                <p className="max-w-xs leading-relaxed text-foreground">
                  {cameraError}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void startCamera()}
                  className="mt-1 gap-1.5"
                >
                  <RefreshCw className="size-3.5" />
                  Coba Buka Kamera Lagi
                </Button>
              </div>
            )}
          </div>

          {cameraError && cameraState !== "error" && (
            <p className="text-xs text-destructive">{cameraError}</p>
          )}

          {/* Fallback Scan dari Gambar */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleImageUpload(e)}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={decodingImage}
              onClick={() => fileInputRef.current?.click()}
              className="w-full gap-1.5 text-xs"
            >
              {decodingImage ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ImageUp className="size-3.5" />
              )}
              Scan dari Gambar / Screenshot
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
