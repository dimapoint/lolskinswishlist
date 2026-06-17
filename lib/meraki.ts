export interface MerakiSkin {
  skinId: number
  skinName: string
  championName: string
  imageUrl: string
  priceRp: number
}

interface MerakiChampionSkin {
  id: number
  name: string
  cost: number
  chromas: unknown[]
}

interface MerakiChampion {
  id: number
  key: string
  name: string
  skins: MerakiChampionSkin[]
}

const BASE_URL = "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US"
const IMAGE_BASE = "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champion-tiles"

let championsCache: MerakiSkin[] | null = null
let cacheTimestamp = 0
const CACHE_TTL_MS = 1000 * 60 * 60

async function getAllSkins(): Promise<MerakiSkin[]> {
  const now = Date.now()
  if (championsCache && now - cacheTimestamp < CACHE_TTL_MS) return championsCache

  const res = await fetch(`${BASE_URL}/champions.json`)
  if (!res.ok) throw new Error(`Meraki API error: ${res.status}`)

  const data: Record<string, MerakiChampion> = await res.json()

  const skins: MerakiSkin[] = []
  for (const champion of Object.values(data)) {
    for (const skin of champion.skins) {
      if (skin.cost <= 0) continue
      const keySlug = `${champion.key}-${skin.name.replace(/\s/g, "")}`
      skins.push({
        skinId: skin.id,
        skinName: skin.name,
        championName: champion.name,
        imageUrl: `${IMAGE_BASE}/${keySlug}.jpg`,
        priceRp: skin.cost,
      })
    }
  }

  championsCache = skins
  cacheTimestamp = now
  return skins
}

export async function searchSkins(query: string): Promise<MerakiSkin[]> {
  const all = await getAllSkins()
  const q = query.toLowerCase()
  return all.filter(
    s =>
      s.skinName.toLowerCase().includes(q) ||
      s.championName.toLowerCase().includes(q)
  )
}

export async function getSkinById(skinId: number): Promise<MerakiSkin | undefined> {
  const all = await getAllSkins()
  return all.find(s => s.skinId === skinId)
}
