import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const items = await prisma.wishlistItem.findMany({
    where: { userId: session.user.id },
    orderBy: { addedAt: "desc" },
  })

  const totalRp = items
    .filter(i => !i.purchasedAt)
    .reduce((sum, i) => sum + i.priceRp, 0)

  return NextResponse.json({ items, totalRp })
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const { skinId, skinName, championName, imageUrl, priceRp } = body

  if (!skinId || !skinName || !priceRp) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 })
  }

  const item = await prisma.wishlistItem.upsert({
    where: { userId_skinId: { userId: session.user.id, skinId } },
    update: {},
    create: { userId: session.user.id, skinId, skinName, championName, imageUrl, priceRp },
  })

  return NextResponse.json({ item }, { status: 201 })
}
