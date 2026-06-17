"use client"

import { useState, useEffect } from "react"
import { useSession } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { SearchBar } from "@/components/SearchBar"
import { SkinCard } from "@/components/SkinCard"

interface Skin {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
}

interface WishlistItemRef {
  id: number
  skinId: number
}

export default function ExplorePage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const [results, setResults] = useState<Skin[]>([])
  const [wishlistItems, setWishlistItems] = useState<WishlistItemRef[]>([])

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  useEffect(() => {
    if (!session) return
    fetch("/api/wishlist")
      .then(r => r.json())
      .then(data => setWishlistItems(data.items ?? []))
  }, [session])

  const wishlistIds = new Set(wishlistItems.map(i => i.skinId))

  const addToWishlist = async (skin: Skin) => {
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(skin),
    })
    if (res.ok) {
      const data = await res.json()
      setWishlistItems(prev => [...prev, { id: data.item.id, skinId: skin.skinId }])
    }
  }

  const removeFromWishlist = async (skinId: number) => {
    const item = wishlistItems.find(i => i.skinId === skinId)
    if (!item) return
    await fetch(`/api/wishlist/${item.id}`, { method: "DELETE" })
    setWishlistItems(prev => prev.filter(i => i.skinId !== skinId))
  }

  if (isPending) return <div style={{ padding: 48, color: "#888" }}>Cargando...</div>

  return (
    <main style={{ maxWidth: 960, margin: "auto", padding: "32px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ fontSize: "1.8rem" }}>Explorar skins</h1>
        <a href="/wishlist" style={{ color: "#c89b3c", textDecoration: "none" }}>
          Mi wishlist →
        </a>
      </div>
      <SearchBar onResults={setResults} />
      {results.length === 0 && (
        <p style={{ color: "#555", marginTop: 32 }}>Escribí al menos 2 caracteres para buscar skins.</p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 24 }}>
        {results.map(skin => (
          <SkinCard
            key={skin.skinId}
            {...skin}
            inWishlist={wishlistIds.has(skin.skinId)}
            onAdd={() => addToWishlist(skin)}
            onRemove={() => removeFromWishlist(skin.skinId)}
          />
        ))}
      </div>
    </main>
  )
}
