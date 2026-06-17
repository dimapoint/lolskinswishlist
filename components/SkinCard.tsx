"use client"

import Image from "next/image"

export interface SkinCardProps {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
  inWishlist: boolean
  purchased?: boolean
  onAdd?: () => void
  onRemove?: () => void
  onTogglePurchased?: () => void
}

export function SkinCard({
  skinName,
  championName,
  imageUrl,
  priceRp,
  inWishlist,
  purchased = false,
  onAdd,
  onRemove,
  onTogglePurchased,
}: SkinCardProps) {
  return (
    <div style={{
      border: "1px solid #333",
      borderRadius: 8,
      overflow: "hidden",
      width: 200,
      background: purchased ? "#111" : "#161616",
      opacity: purchased ? 0.7 : 1,
      transition: "opacity 0.2s",
    }}>
      <div style={{ position: "relative", width: 200, height: 112, background: "#0a0a0a" }}>
        <Image
          src={imageUrl}
          alt={skinName}
          fill
          style={{ objectFit: "cover" }}
          unoptimized
        />
      </div>
      <div style={{ padding: 12 }}>
        <div style={{ fontWeight: "bold", fontSize: "0.9rem", marginBottom: 2 }}>{skinName}</div>
        <div style={{ color: "#888", fontSize: "0.8rem", marginBottom: 8 }}>{championName}</div>
        <div style={{ color: "#c89b3c", fontWeight: "bold", marginBottom: 10 }}>
          {priceRp.toLocaleString()} RP
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {!inWishlist ? (
            <button
              onClick={onAdd}
              style={{ flex: 1, fontSize: "0.8rem", padding: "6px 8px" }}
            >
              + Wishlist
            </button>
          ) : (
            <>
              <button
                onClick={onRemove}
                style={{ fontSize: "0.8rem", padding: "6px 10px", color: "#888" }}
                title="Quitar de wishlist"
              >
                ✕
              </button>
              <button
                onClick={onTogglePurchased}
                style={{
                  flex: 1,
                  fontSize: "0.8rem",
                  padding: "6px 8px",
                  background: purchased ? "#222" : "#1a2a1a",
                  color: purchased ? "#888" : "#6aaa6a",
                  borderColor: purchased ? "#333" : "#3a6a3a",
                }}
              >
                {purchased ? "Desmarcar" : "✓ Comprada"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
