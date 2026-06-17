import { NextRequest, NextResponse } from "next/server"
import { searchSkins } from "@/lib/meraki"

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? ""
  if (q.length < 2) {
    return NextResponse.json({ skins: [] })
  }
  const skins = await searchSkins(q)
  return NextResponse.json({ skins: skins.slice(0, 30) })
}
