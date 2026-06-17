"use client"

import { useSession, signOut } from "@/lib/auth-client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { PushToggle } from "@/components/PushToggle"
import Link from "next/link"

export default function SettingsPage() {
  const { data: session, isPending } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (!isPending && !session) router.push("/")
  }, [session, isPending, router])

  if (isPending) return <div style={{ padding: 48, color: "#888" }}>Cargando...</div>

  return (
    <main style={{ maxWidth: 640, margin: "auto", padding: "32px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 40 }}>
        <h1 style={{ fontSize: "1.8rem" }}>Configuración</h1>
        <Link href="/wishlist" style={{ color: "#888", textDecoration: "none" }}>
          ← Wishlist
        </Link>
      </div>

      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: "1.1rem", color: "#888", marginBottom: 12 }}>CUENTA</h2>
        <p style={{ color: "#e5e5e5", marginBottom: 4 }}>{session?.user?.name}</p>
        <p style={{ color: "#666", fontSize: "0.9rem", marginBottom: 16 }}>{session?.user?.email}</p>
        <button
          onClick={() => signOut().then(() => router.push("/"))}
          style={{ color: "#888", borderColor: "#333" }}
        >
          Cerrar sesión
        </button>
      </section>

      <section>
        <h2 style={{ fontSize: "1.1rem", color: "#888", marginBottom: 12 }}>NOTIFICACIONES</h2>
        <p style={{ color: "#666", fontSize: "0.9rem", marginBottom: 20, lineHeight: 1.5 }}>
          Las alertas por email se envían a <strong style={{ color: "#e5e5e5" }}>{session?.user?.email}</strong> cuando
          una skin de tu wishlist entra en oferta.
        </p>
        <PushToggle />
      </section>
    </main>
  )
}
