import { describe, it, expect } from "bun:test"
import { filterUsersToNotify } from "@/lib/sale-detector"

describe("filterUsersToNotify", () => {
  it("devuelve pares userId+skinId donde el skin está en oferta y no fue notificado", () => {
    const saleSkinIds = [101, 202]
    const wishlistItems = [
      { userId: "user-1", skinId: 101 },
      { userId: "user-1", skinId: 303 },
      { userId: "user-2", skinId: 202 },
      { userId: "user-3", skinId: 101 },
    ]
    const alreadyNotified = new Set(["user-3:101"])
    const result = filterUsersToNotify(saleSkinIds, wishlistItems, alreadyNotified)
    expect(result).toHaveLength(2)
    expect(result).toContainEqual({ userId: "user-1", skinId: 101 })
    expect(result).toContainEqual({ userId: "user-2", skinId: 202 })
  })

  it("no notifica skins que no están en oferta", () => {
    const result = filterUsersToNotify([999], [{ userId: "u1", skinId: 1 }], new Set())
    expect(result).toHaveLength(0)
  })

  it("no notifica si el par userId:skinId ya está notificado", () => {
    const result = filterUsersToNotify([101], [{ userId: "u1", skinId: 101 }], new Set(["u1:101"]))
    expect(result).toHaveLength(0)
  })

  it("devuelve array vacío con wishlist vacía", () => {
    const result = filterUsersToNotify([101, 202], [], new Set())
    expect(result).toHaveLength(0)
  })

  it("maneja múltiples skins en oferta correctamente", () => {
    const result = filterUsersToNotify(
      [101, 202, 303],
      [
        { userId: "u1", skinId: 101 },
        { userId: "u1", skinId: 202 },
        { userId: "u2", skinId: 303 },
      ],
      new Set(["u1:101"])
    )
    expect(result).toHaveLength(2)
    expect(result).toContainEqual({ userId: "u1", skinId: 202 })
    expect(result).toContainEqual({ userId: "u2", skinId: 303 })
  })
})
