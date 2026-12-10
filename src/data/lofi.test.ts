import { describe, expect, it } from "vitest"

import { LOFI_CHANNELS, tidyRetiredDefaults } from "@/data/lofi"

const entry = (id: string, title: string) => ({ id, title, url: `https://www.youtube.com/watch?v=${id}`, author: "" })

describe("tidyRetiredDefaults", () => {
  it("drops dead or mislabelled old defaults saved under their old titles", () => {
    const saved = [
      entry("jfKfPfyJRdk", "lofi hip hop radio - beats to relax/study to"),
      entry("1-xGerv5FOk", "Lofi Music for Studying, Relaxing, and Gaming"),
      entry("abcdefghijk", "Something I added"),
    ]
    expect(tidyRetiredDefaults(saved).map((v) => v.title)).toEqual(["Something I added"])
  })

  it("corrects titles of old defaults that still play", () => {
    const [fixed] = tidyRetiredDefaults([entry("4xDzrJKXOOY", "24/7 lofi hip hop radio - beats to study/relax/game to")])
    expect(fixed.title).toBe("synthwave radio 🌌 beats to chill/game to")
  })

  it("leaves a user's own copy of the same video alone", () => {
    const mine = entry("1-xGerv5FOk", "Alan Walker - Alone")
    expect(tidyRetiredDefaults([mine])).toEqual([mine])
  })

  it("never touches the current defaults", () => {
    expect(tidyRetiredDefaults(LOFI_CHANNELS)).toEqual(LOFI_CHANNELS)
  })
})
