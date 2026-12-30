"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Input } from "@/components/ui/input"
import {
  DATA_RISMA_ROLE_LABELS,
  type DataRisma,
} from "@/types/data-risma"
import { Check, Search } from "lucide-react"

interface RismaMemberComboboxProps {
  id?: string
  value: string
  onChange: (value: string) => void
  members: DataRisma[]
  placeholder?: string
  required?: boolean
}

export default function RismaMemberCombobox({
  id,
  value,
  onChange,
  members,
  placeholder = "Ketik atau pilih nama anggota RISMA...",
  required = false,
}: RismaMemberComboboxProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [])

  const trimmed = value.trim()

  const filtered = useMemo(() => {
    if (!trimmed) return members.slice(0, 12)
    const q = trimmed.toLowerCase()
    return members
      .filter(
        (m) =>
          m.nama.toLowerCase().includes(q) ||
          m.rt.toLowerCase().includes(q) ||
          m.jabatan.toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [members, trimmed])

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            setOpen(true)
          }}
          placeholder={placeholder}
          autoComplete="off"
          required={required}
          className="pl-8"
        />
      </div>

      {open && filtered.length > 0 && (
        <div className="absolute z-50 mt-1.5 w-full overflow-hidden rounded-lg border border-border bg-popover shadow-md">
          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map((m) => {
              const selected =
                m.nama.toLowerCase() === trimmed.toLowerCase()
              const roleLabel = m.roles
                .map((r) => DATA_RISMA_ROLE_LABELS[r])
                .join(", ")
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.nama)
                    setOpen(false)
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-popover-foreground transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {m.nama}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {[
                        m.rt ? `RT ${m.rt}` : "",
                        roleLabel,
                        m.jabatan,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  {selected && (
                    <Check className="size-3.5 shrink-0 text-primary" />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
