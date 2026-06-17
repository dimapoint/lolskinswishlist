import { BuyRpButton } from "./BuyRpButton"

interface WishlistSummaryProps {
  totalRp: number
  itemCount: number
}

export function WishlistSummary({ totalRp, itemCount }: WishlistSummaryProps) {
  return (
    <div style={{
      background: "#1a1209",
      border: "1px solid #c89b3c",
      borderRadius: 8,
      padding: "20px 24px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 16,
    }}>
      <div>
        <div style={{ color: "#888", fontSize: "0.85rem" }}>Total estimado ({itemCount} skins)</div>
        <div style={{ color: "#c89b3c", fontSize: "2rem", fontWeight: "bold" }}>
          {totalRp.toLocaleString()} RP
        </div>
      </div>
      <BuyRpButton label="Comprar RP →" />
    </div>
  )
}
