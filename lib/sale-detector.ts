export interface RemoteSale {
  skinId: number
  discountPercent: number
  startDate: string
  endDate: string
}

export interface RemoteSalesResponse {
  sales: RemoteSale[]
}

export async function fetchCurrentSales(): Promise<RemoteSale[]> {
  const url = process.env.SALE_TRACKER_URL
  if (!url) return []

  const res = await fetch(url, { next: { revalidate: 0 } })
  if (!res.ok) return []

  const data: RemoteSalesResponse = await res.json()
  return data.sales ?? []
}

export function filterUsersToNotify(
  saleSkinIds: number[],
  wishlistItems: { userId: string; skinId: number }[],
  alreadyNotified: Set<string>
): { userId: string; skinId: number }[] {
  const saleSet = new Set(saleSkinIds)
  return wishlistItems.filter(item => {
    if (!saleSet.has(item.skinId)) return false
    return !alreadyNotified.has(`${item.userId}:${item.skinId}`)
  })
}
