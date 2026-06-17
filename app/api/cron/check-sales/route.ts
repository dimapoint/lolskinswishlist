import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { fetchCurrentSales, filterUsersToNotify } from "@/lib/sale-detector"
import { sendPushNotification, buildPushPayload } from "@/lib/push"
import { sendSaleEmail } from "@/lib/email"
import { getSkinById } from "@/lib/meraki"

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const sales = await fetchCurrentSales()
  if (sales.length === 0) {
    return NextResponse.json({ notified: 0, message: "No sales found" })
  }

  const saleSkinIds = sales.map(s => s.skinId)

  const wishlistItems = await prisma.wishlistItem.findMany({
    where: { skinId: { in: saleSkinIds }, purchasedAt: null },
    select: { userId: true, skinId: true },
  })

  if (wishlistItems.length === 0) {
    return NextResponse.json({ notified: 0 })
  }

  // Buscar o crear SkinSale entries
  const existingSales = await prisma.skinSale.findMany({
    where: { skinId: { in: saleSkinIds } },
  })

  const existingKeys = new Set(
    existingSales.map(s => `${s.skinId}:${s.startDate.toISOString().split("T")[0]}`)
  )

  const newSales = sales.filter(
    s => !existingKeys.has(`${s.skinId}:${s.startDate}`)
  )

  const createdSales = await Promise.all(
    newSales.map(s =>
      prisma.skinSale.create({
        data: {
          skinId: s.skinId,
          discountPercent: s.discountPercent,
          startDate: new Date(s.startDate),
          endDate: new Date(s.endDate),
        },
      })
    )
  )

  const allSales = [...existingSales, ...createdSales]
  const saleMap = new Map(allSales.map(s => [s.skinId, s]))

  const sentNotifications = await prisma.notification.findMany({
    where: {
      saleId: { in: allSales.map(s => s.id) },
      userId: { in: [...new Set(wishlistItems.map(i => i.userId))] },
    },
    select: { userId: true, skinId: true },
  })

  const alreadyNotified = new Set(sentNotifications.map(n => `${n.userId}:${n.skinId}`))
  const toNotify = filterUsersToNotify(saleSkinIds, wishlistItems, alreadyNotified)

  let notifiedCount = 0

  for (const { userId, skinId } of toNotify) {
    const sale = saleMap.get(skinId)
    if (!sale) continue

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { pushSubscriptions: true },
    })
    if (!user) continue

    const skin = await getSkinById(skinId)
    if (!skin) continue

    const payload = buildPushPayload({
      skinName: skin.skinName,
      discountPercent: sale.discountPercent,
      priceRp: skin.priceRp,
    })

    const pushResults = await Promise.allSettled(
      user.pushSubscriptions.map(sub =>
        sendPushNotification({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }, payload)
      )
    )

    const pushSent = pushResults.some(r => r.status === "fulfilled")

    await sendSaleEmail({
      to: user.email,
      skinName: skin.skinName,
      championName: skin.championName,
      discountPercent: sale.discountPercent,
      priceRp: skin.priceRp,
      imageUrl: skin.imageUrl,
    }).catch(() => {})

    await prisma.notification.create({
      data: {
        userId,
        skinId,
        saleId: sale.id,
        channel: pushSent ? "BOTH" : "EMAIL",
      },
    })

    notifiedCount++
  }

  return NextResponse.json({ notified: notifiedCount })
}
