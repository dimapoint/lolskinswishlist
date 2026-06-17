"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { SkinCard } from "@/components/SkinCard"
import { WishlistSummary } from "@/components/WishlistSummary"
import Link from "next/link"

interface WishlistItem {
  id: number
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
  purchasedAt: string | null
}

export default function WishlistPage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [totalRp, setTotalRp] = useState(0)

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  const loadWishlist = useCallback(async () => {
    const res = await fetch("/api/wishlist")
    const data = await res.json()
    setItems(data.items ?? [])
    setTotalRp(data.totalRp ?? 0)
  }, [])

  useEffect(() => {
    if (session) loadWishlist()
  }, [session, loadWishlist])

  const remove = async (id: number) => {
    await fetch(`/api/wishlist/${id}`, { method: "DELETE" })
    await loadWishlist()
  }

  const togglePurchased = async (id: number) => {
    await fetch(`/api/wishlist/${id}`, { method: "PATCH" })
    await loadWishlist()
  }

  if (isPending) return <div style={{ padding: 48, color: "#888" }}>Cargando...</div>

  const unpurchased = items.filter(i => !i.purchasedAt)
  const purchased = items.filter(i => i.purchasedAt)

  return (
    <main style={{ maxWidth: 960, margin: "auto", padding: "32px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ fontSize: "1.8rem" }}>Mi wishlist</h1>
        <div style={{ display: "flex", gap: 16 }}>
          <Link href="/explore" style={{ color: "#c89b3c", textDecoration: "none" }}>
            + Explorar skins
          </Link>
          <Link href="/settings" style={{ color: "#888", textDecoration: "none" }}>
            Configuración
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <p style={{ color: "#555" }}>
          Tu wishlist está vacía.{" "}
          <Link href="/explore" style={{ color: "#c89b3c" }}>
            Explorá skins
          </Link>
        </p>
      ) : (
        <>
          <WishlistSummary totalRp={totalRp} itemCount={unpurchased.length} />

          {unpurchased.length > 0 && (
            <>
              <h2 style={{ marginTop: 32, marginBottom: 16, fontSize: "1.1rem", color: "#888" }}>
                PENDIENTES ({unpurchased.length})
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                {unpurchased.map(item => (
                  <SkinCard
                    key={item.id}
                    {...item}
                    inWishlist={true}
                    purchased={false}
                    onRemove={() => remove(item.id)}
                    onTogglePurchased={() => togglePurchased(item.id)}
                  />
                ))}
              </div>
            </>
          )}

          {purchased.length > 0 && (
            <>
              <h2 style={{ marginTop: 40, marginBottom: 16, fontSize: "1.1rem", color: "#555" }}>
                COMPRADAS ({purchased.length})
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                {purchased.map(item => (
                  <SkinCard
                    key={item.id}
                    {...item}
                    inWishlist={true}
                    purchased={true}
                    onRemove={() => remove(item.id)}
                    onTogglePurchased={() => togglePurchased(item.id)}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </main>
  )
}
