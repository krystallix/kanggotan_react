"use client"

import { useState } from "react"
import {
    Alert,
    AlertDescription,
} from "@/components/ui/alert"
import { InfoIcon, X } from "lucide-react"

export function CloseableAlert() {
    const [open, setOpen] = useState(true)

    if (!open) return null

    return (
        <Alert className="relative flex items-center justify-center gap-2.5 bg-yellow-50 px-10 py-3 text-center text-yellow-700">
            <InfoIcon className="size-4 shrink-0 translate-y-0" />
            <AlertDescription className="text-center text-yellow-700">
                Apabila terdapat kesalahan penulisan, silakan klik tombol di samping nama pengirim atau arwah yang akan diubah.
            </AlertDescription>
            <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-yellow-700 hover:bg-yellow-100"
                aria-label="Tutup"
            >
                <X className="h-4 w-4" />
            </button>
        </Alert>
    )
}
