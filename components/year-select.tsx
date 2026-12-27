"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useSyncExternalStore } from "react"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type YearSelectProps = {
  years: number[]
  selectedYear: number
}

const emptySubscribe = () => () => {}

export default function YearSelect({ years, selectedYear }: YearSelectProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  const handleYearChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("year", value)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  if (!mounted) {
    return <div className="h-9 w-28 rounded-md border border-input bg-transparent" />
  }

  return (
    <Select value={selectedYear.toString()} onValueChange={handleYearChange}>
      <SelectTrigger className="w-28">
        <SelectValue placeholder="Pilih tahun" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Tahun Hijriah</SelectLabel>
          {years.map((year) => (
            <SelectItem key={year} value={year.toString()}>
              {year} H
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
