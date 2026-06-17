import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "LoL Skins Wishlist",
  description: "Guardá tus skins favoritas y recibí alertas cuando entren en oferta",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  )
}
