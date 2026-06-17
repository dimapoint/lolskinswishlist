import webpush from "web-push"

if (process.env.VAPID_EMAIL && process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_EMAIL,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  )
}

export function buildPushPayload(opts: {
  skinName: string
  discountPercent: number
  priceRp: number
}): string {
  const salePrice = Math.round(opts.priceRp * (1 - opts.discountPercent / 100))
  return JSON.stringify({
    title: "¡Tu skin está en oferta!",
    body: `${opts.skinName} tiene ${opts.discountPercent}% de descuento — ahora ${salePrice} RP (antes ${opts.priceRp} RP)`,
    icon: "/icon-192.png",
  })
}

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string
): Promise<void> {
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
    payload
  )
}
