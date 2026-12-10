// A Space is a ready-made scene: one looping wallpaper plus an ambient mix.
// `wallpaper` is the name of a Pixabay clip in wallpaper-data (silent video,
// so the mix is what you hear); `sounds` maps SOUND_SCENES ids to volume 0–100.
export interface Space {
  id: string
  name: string
  description: string
  wallpaper: string
  sounds: Record<string, number>
}

export const SPACES: Space[] = [
  {
    id: "rainy-window",
    name: "Rainy window",
    description: "Rain on the glass, a storm somewhere far off",
    wallpaper: "rainy window",
    sounds: { rain: 70, thunder: 25 },
  },
  {
    id: "cozy-cabin",
    name: "Cozy cabin",
    description: "A crackling fire while the wind picks up outside",
    wallpaper: "cozy cabin",
    sounds: { fireplace: 70, wind: 25 },
  },
  {
    id: "corner-cafe",
    name: "Corner café",
    description: "Low chatter and a light drizzle on the awning",
    wallpaper: "coffee",
    sounds: { cafe: 60, rain: 20 },
  },
  {
    id: "library",
    name: "Library",
    description: "Still air and the soft click of keys",
    wallpaper: "Library corridor",
    sounds: { brownNoise: 35, keyboard: 25 },
  },
  {
    id: "forest-morning",
    name: "Forest morning",
    description: "Birdsong over a field of tall grass",
    wallpaper: "Grass Fields",
    sounds: { forest: 55, birds: 45 },
  },
  {
    id: "seaside",
    name: "Seaside",
    description: "Waves rolling in, one after another",
    wallpaper: "Ocean waves",
    sounds: { ocean: 70, wind: 15 },
  },
  {
    id: "snowfall",
    name: "Snowfall",
    description: "Hushed woods under a cold wind",
    wallpaper: "snowy woods",
    sounds: { wind: 45, pinkNoise: 20 },
  },
  {
    id: "campfire",
    name: "Campfire",
    description: "A small fire under the trees at night",
    wallpaper: "camping",
    sounds: { fireplace: 55, forest: 30 },
  },
  {
    id: "city-night",
    name: "City at night",
    description: "Streets that never quite go quiet",
    wallpaper: "seoul street",
    sounds: { NY_Morning: 45, rain: 15 },
  },
]
