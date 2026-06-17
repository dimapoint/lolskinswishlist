import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/db"
import { headers } from "next/headers"

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const itemId = parseInt(id, 10)

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } })
  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  await prisma.wishlistItem.delete({ where: { id: itemId } })
  return NextResponse.json({ success: true })
}

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const itemId = parseInt(id, 10)

  const item = await prisma.wishlistItem.findUnique({ where: { id: itemId } })
  if (!item || item.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const updated = await prisma.wishlistItem.update({
    where: { id: itemId },
    data: { purchasedAt: item.purchasedAt ? null : new Date() },
  })

  return NextResponse.json({ item: updated })
}
