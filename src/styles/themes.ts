export const themes = [
  "light",
  "dark",
  "dracula",
  "solarpunk",
  "nord",
  "grand-line",
  "starship-hud",
  "matcha-latte",
  "cyberpunk",
  "neon",
  "matrix",
  "retro",
  "canyon-glow",
  "ocean",
  "monokai",
  "shinobi-sunset",
  "twilight-indigo",
  "lumora",
  "art-deco",
  "lavender",
  "sunset",
  "espresso",
  "barbie",
  "blueprint",
  "vscode",
  "old-manuscript",
  "noctis",
  "pixel-arcade",
  "brutalism",
  "doom-64",
  "forest",
  "aurora-dusk",
  "desert-glass",
  "zen-mist",
  "cloudbound",
  "pebble-shore",
  "lavender-fields",
  "sunset-bistro",
  "serene-tropic",
  "industrial-dawn",
  "nordic-orchard",
] as const

export type Theme = (typeof themes)[number]

export type Scheme = "light" | "dark"

// Drives the `dark:` Tailwind variant and native `color-scheme`.
// Classified from each theme's --background lightness in themes.css.
const DARK_THEMES = new Set<string>([
  "dark",
  "dracula",
  "nord",
  "cyberpunk",
  "neon",
  "matrix",
  "monokai",
  "espresso",
  "forest",
  "noctis",
  "vscode",
  "brutalism",
  "starship-hud",
  "art-deco",
  "twilight-indigo",
  "blueprint",
  "canyon-glow",
  "pixel-arcade",
  "aurora-dusk",
])

export function schemeForTheme(theme: string | undefined): Scheme {
  return theme && DARK_THEMES.has(theme) ? "dark" : "light"
}

export const DARK_THEME_LIST = Array.from(DARK_THEMES) as Theme[]
export const LIGHT_THEME_LIST = themes.filter((t) => !DARK_THEMES.has(t))
