"use client"

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface AutoCompleteProps {
  data: string[]
  value?: string
  placeholder?: string
  className?: string
  onValueChange?: (value: string) => void
  onEnterNext?: () => void
  onKeyDownExtra?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  inputRef?: React.Ref<HTMLInputElement>
  maxSuggestions?: number
  debounceMs?: number
  id?: string
}

interface PreprocessedItem {
  original: string
  lowercase: string
}

function AutoComplete({
  data,
  value: controlledValue,
  placeholder = "Ketik nama...",
  className,
  onValueChange,
  onEnterNext,
  onKeyDownExtra,
  inputRef: externalRef,
  maxSuggestions = 30,
  debounceMs = 50,
  id,
}: AutoCompleteProps) {
  const isControlled = controlledValue !== undefined
  const [internalValue, setInternalValue] = useState(controlledValue ?? "")
  const inputValue = isControlled ? controlledValue : internalValue

  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showPopover, setShowPopover] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  const localInputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof externalRef === "function") {
      externalRef(localInputRef.current)
      return () => {
        externalRef(null)
      }
    }
  }, [externalRef])

  React.useImperativeHandle(
    typeof externalRef === "object" ? externalRef : null,
    () => localInputRef.current as HTMLInputElement
  )

  const preprocessedData = useMemo<PreprocessedItem[]>(
    () =>
      data.map((item) => ({
        original: item,
        lowercase: item.toLowerCase(),
      })),
    [data]
  )

  const filterSuggestions = useCallback(
    (query: string) => {
      const trimmed = query.trim().toLowerCase()
      if (!trimmed) {
        setSuggestions([])
        setShowPopover(false)
        return
      }

      const startsWith: string[] = []
      const includes: string[] = []

      for (let i = 0; i < preprocessedData.length; i++) {
        const item = preprocessedData[i]
        if (item.lowercase === trimmed) continue
        if (item.lowercase.startsWith(trimmed)) {
          startsWith.push(item.original)
        } else if (item.lowercase.includes(trimmed)) {
          includes.push(item.original)
        }
        if (startsWith.length >= maxSuggestions) break
      }

      const results = [...startsWith, ...includes].slice(0, maxSuggestions)
      setSuggestions(results)
      setShowPopover(results.length > 0)
    },
    [preprocessedData, maxSuggestions]
  )

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value
      if (!isControlled) setInternalValue(next)
      setSelectedIndex(-1)
      onValueChange?.(next)

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = setTimeout(() => {
        filterSuggestions(next)
      }, debounceMs)
    },
    [isControlled, onValueChange, filterSuggestions, debounceMs]
  )

  useEffect(() => {
    if (!showPopover) return
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowPopover(false)
        setSelectedIndex(-1)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [showPopover])

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  const handleSelectSuggestion = useCallback(
    (suggestion: string, keepFocus = true) => {
      if (!isControlled) setInternalValue(suggestion)
      setShowPopover(false)
      setSuggestions([])
      setSelectedIndex(-1)
      onValueChange?.(suggestion)
      if (keepFocus) localInputRef.current?.focus()
    },
    [isControlled, onValueChange]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDownExtra?.(e)
      if (e.defaultPrevented) return

      if (showPopover && suggestions.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault()
          setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0))
          return
        }
        if (e.key === "ArrowUp") {
          e.preventDefault()
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1))
          return
        }
        if (e.key === "Escape") {
          e.preventDefault()
          setShowPopover(false)
          setSelectedIndex(-1)
          return
        }
        if (e.key === "Tab" && !e.shiftKey && selectedIndex >= 0) {
          handleSelectSuggestion(suggestions[selectedIndex], false)
          return
        }
        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          if (selectedIndex >= 0) {
            handleSelectSuggestion(suggestions[selectedIndex], true)
          } else {
            setShowPopover(false)
            setSelectedIndex(-1)
            onEnterNext?.()
          }
          return
        }
      } else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
        if (onEnterNext) {
          e.preventDefault()
          onEnterNext()
        }
      }
    },
    [showPopover, selectedIndex, suggestions, handleSelectSuggestion, onEnterNext, onKeyDownExtra]
  )

  useEffect(() => {
    if (selectedIndex < 0 || !listRef.current) return
    const el = listRef.current.children[selectedIndex] as HTMLElement | undefined
    el?.scrollIntoView({ block: "nearest" })
  }, [selectedIndex])

  return (
    <div ref={containerRef} className="relative">
      <Input
        id={id}
        ref={localInputRef}
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          setTimeout(() => {
            setShowPopover(false)
            setSelectedIndex(-1)
          }, 100)
        }}
        placeholder={placeholder}
        className={cn("h-9 text-sm capitalize", className)}
        autoComplete="off"
      />

      {showPopover && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute top-full right-0 left-0 z-50 mt-1 max-h-52 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion}-${index}`}
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={selectedIndex === index}
              onMouseDown={(e) => {
                e.preventDefault()
                handleSelectSuggestion(suggestion)
              }}
              onMouseEnter={() => setSelectedIndex(index)}
              className={cn(
                "flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium capitalize transition-colors",
                selectedIndex === index
                  ? "bg-primary/10 text-primary"
                  : "text-foreground hover:bg-secondary"
              )}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default AutoComplete
