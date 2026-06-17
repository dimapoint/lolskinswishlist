"use client"

import { useState, useEffect } from "react"

export function PushToggle() {
  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined") return
    setSupported("serviceWorker" in navigator && "PushManager" in window)

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then(reg => {
        reg.pushManager.getSubscription().then(sub => setSubscribed(!!sub))
      })
    }
  }, [])

  const toggle = async () => {
    setLoading(true)
    try {
      const reg = await navigator.serviceWorker.ready

      if (subscribed) {
        const sub = await reg.pushManager.getSubscription()
        if (sub) {
          await sub.unsubscribe()
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          })
        }
        setSubscribed(false)
      } else {
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
        })
        const json = sub.toJSON()
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: sub.endpoint,
            p256dh: json.keys?.p256dh,
            auth: json.keys?.auth,
          }),
        })
        setSubscribed(true)
      }
    } finally {
      setLoading(false)
    }
  }

  if (!supported) {
    return <p style={{ color: "#888" }}>Tu navegador no soporta notificaciones push.</p>
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <span>Notificaciones push</span>
      <button
        onClick={toggle}
        disabled={loading}
        style={{
          background: subscribed ? "#c89b3c" : "#222",
          color: subscribed ? "#0a0a0a" : "#e5e5e5",
          borderColor: subscribed ? "#c89b3c" : "#444",
          borderRadius: 20,
          padding: "6px 16px",
          minWidth: 80,
        }}
      >
        {loading ? "..." : subscribed ? "Activas" : "Activar"}
      </button>
    </div>
  )
}
