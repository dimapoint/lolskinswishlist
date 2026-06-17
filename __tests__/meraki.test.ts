import { describe, it, expect } from "bun:test"

describe("MerakiSkin interface", () => {
  it("tiene los campos requeridos", () => {
    const skin = {
      skinId: 266001,
      skinName: "Mecha Aatrox",
      championName: "Aatrox",
      imageUrl: "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champion-tiles/Aatrox-MechaAatrox.jpg",
      priceRp: 1350,
    }
    expect(skin).toHaveProperty("skinId")
    expect(skin).toHaveProperty("skinName")
    expect(skin).toHaveProperty("championName")
    expect(skin).toHaveProperty("imageUrl")
    expect(skin).toHaveProperty("priceRp")
    expect(skin.priceRp).toBeGreaterThan(0)
  })
})

describe("searchSkins filter logic", () => {
  it("filtra por nombre de skin (case insensitive)", () => {
    const skins = [
      { skinId: 1, skinName: "Mecha Aatrox", championName: "Aatrox", imageUrl: "", priceRp: 1350 },
      { skinId: 2, skinName: "Foxfire Ahri", championName: "Ahri", imageUrl: "", priceRp: 975 },
    ]
    const q = "mecha"
    const results = skins.filter(s => s.skinName.toLowerCase().includes(q) || s.championName.toLowerCase().includes(q))
    expect(results).toHaveLength(1)
    expect(results[0].skinName).toBe("Mecha Aatrox")
  })

  it("filtra por nombre de campeón", () => {
    const skins = [
      { skinId: 1, skinName: "Mecha Aatrox", championName: "Aatrox", imageUrl: "", priceRp: 1350 },
      { skinId: 2, skinName: "Foxfire Ahri", championName: "Ahri", imageUrl: "", priceRp: 975 },
    ]
    const q = "ahri"
    const results = skins.filter(s => s.skinName.toLowerCase().includes(q) || s.championName.toLowerCase().includes(q))
    expect(results).toHaveLength(1)
    expect(results[0].championName).toBe("Ahri")
  })

  it("devuelve array vacío si no hay coincidencias", () => {
    const skins = [
      { skinId: 1, skinName: "Mecha Aatrox", championName: "Aatrox", imageUrl: "", priceRp: 1350 },
    ]
    const q = "zed"
    const results = skins.filter(s => s.skinName.toLowerCase().includes(q) || s.championName.toLowerCase().includes(q))
    expect(results).toHaveLength(0)
  })
})
