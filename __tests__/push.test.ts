import { describe, it, expect } from "bun:test"
import { buildPushPayload } from "@/lib/push"

describe("buildPushPayload", () => {
  it("construye el payload con título correcto", () => {
    const payload = buildPushPayload({ skinName: "Foxfire Ahri", discountPercent: 50, priceRp: 975 })
    const parsed = JSON.parse(payload)
    expect(parsed.title).toBe("¡Tu skin está en oferta!")
  })

  it("incluye el nombre de la skin y el descuento en el body", () => {
    const payload = buildPushPayload({ skinName: "Foxfire Ahri", discountPercent: 50, priceRp: 975 })
    const parsed = JSON.parse(payload)
    expect(parsed.body).toContain("Foxfire Ahri")
    expect(parsed.body).toContain("50%")
  })

  it("calcula correctamente el precio con descuento", () => {
    const payload = buildPushPayload({ skinName: "Mecha Aatrox", discountPercent: 50, priceRp: 1350 })
    const parsed = JSON.parse(payload)
    expect(parsed.body).toContain("675")
    expect(parsed.body).toContain("1350")
  })

  it("incluye el campo icon", () => {
    const payload = buildPushPayload({ skinName: "Test", discountPercent: 30, priceRp: 1000 })
    const parsed = JSON.parse(payload)
    expect(parsed).toHaveProperty("icon")
  })

  it("redondea el precio con descuento", () => {
    const payload = buildPushPayload({ skinName: "Test", discountPercent: 30, priceRp: 975 })
    const parsed = JSON.parse(payload)
    expect(parsed.body).toContain("683")
  })
})
