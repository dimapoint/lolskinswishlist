import { BuyRpButton } from "@/components/BuyRpButton"
import Link from "next/link"

export default function LandingPage() {
  return (
    <main style={{ maxWidth: 640, margin: "auto", padding: "80px 24px", fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: "2.5rem", fontWeight: "bold", marginBottom: 12 }}>
        LoL Skins Wishlist
      </h1>
      <p style={{ fontSize: "1.15rem", color: "#888", marginBottom: 48, lineHeight: 1.6 }}>
        Guardá las skins que querés y recibí una alerta por email y push cuando entren en oferta.
      </p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link
          href="/api/auth/signin/google"
          style={{
            background: "#c89b3c",
            color: "#0a0a0a",
            padding: "12px 28px",
            borderRadius: 6,
            textDecoration: "none",
            fontWeight: "bold",
            fontSize: "1rem",
          }}
        >
          Entrar con Google
        </Link>
        <BuyRpButton label="Comprar RP →" />
      </div>
    </main>
  )
}
