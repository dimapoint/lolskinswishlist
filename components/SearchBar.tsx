"use client"

import { useState, useCallback } from "react"

interface SearchResult {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
}

interface SearchBarProps {
  onResults: (skins: SearchResult[]) => void
  placeholder?: string
}

export function SearchBar({ onResults, placeholder = "Buscar skin o campeón..." }: SearchBarProps) {
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { onResults([]); return }
    setLoading(true)
    try {
      const res = await fetch(`/api/skins/search?q=${encodeURIComponent(q)}`)
      const data = await res.json()
      onResults(data.skins ?? [])
    } finally {
      setLoading(false)
    }
  }, [onResults])

  return (
    <div style={{ position: "relative" }}>
      <input
        type="text"
        value={query}
        onChange={e => { setQuery(e.target.value); search(e.target.value) }}
        placeholder={placeholder}
        style={{
          width: "100%",
          padding: "10px 40px 10px 16px",
          fontSize: "1rem",
          borderRadius: 6,
          border: "1px solid #444",
          background: "#111",
          color: "#e5e5e5",
          boxSizing: "border-box",
          outline: "none",
        }}
      />
      {loading && (
        <span style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "#888" }}>
          ⟳
        </span>
      )}
    </div>
  )
}
