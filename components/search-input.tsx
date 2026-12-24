"use client"

import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Search, X } from "lucide-react"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useState, useTransition, useEffect, useRef } from "react"

type SearchInputProps = {
  totalResults?: number
  placeholder?: string
}

export default function SearchInput({
  totalResults,
  placeholder = "Cari...",
}: SearchInputProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const urlSearch = searchParams.get("search") || ""
  const [search, setSearch] = useState(urlSearch)
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch)
  const [isPending, startTransition] = useTransition()
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch)
    setSearch(urlSearch)
  }

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    if (urlSearch === search) return

    timeoutRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())

      if (search) {
        params.set("search", search)
        params.set("page", "1")
      } else {
        params.delete("search")
      }

      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`, {
          scroll: false,
        })
      })
    }, 450)

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  return (
    <InputGroup>
      <InputGroupInput
        className="text-xs md:text-sm"
        placeholder={placeholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <InputGroupAddon>
        <Search className={isPending ? "animate-pulse text-primary" : ""} />
      </InputGroupAddon>
      {search && (
        <InputGroupAddon align="inline-end">
          <button
            type="button"
            onClick={() => setSearch("")}
            aria-label="Hapus pencarian"
            className="rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </InputGroupAddon>
      )}
      {totalResults !== undefined && (
        <InputGroupAddon className="hidden md:block" align="inline-end">
          {totalResults} Hasil
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
