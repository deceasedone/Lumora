export type VideoItem = {
  id: string
  title: string
  url: string
  author: string
}

// Default playlist for new users. Each was checked to play embedded and to be
// what its title says (December 2026); the player skips any that later stop.
export const LOFI_CHANNELS: VideoItem[] = [
  {
    id: "rFZHOHl-L8A",
    title: "lofi hip hop radio 📚 beats to relax/study to",
    url: "https://www.youtube.com/watch?v=rFZHOHl-L8A",
    author: "Lofi Girl",
  },
  {
    id: "4xDzrJKXOOY",
    title: "synthwave radio 🌌 beats to chill/game to",
    url: "https://www.youtube.com/watch?v=4xDzrJKXOOY",
    author: "Lofi Girl",
  },
  {
    id: "JD-kMIpDfnY",
    title: "lofi hip hop radio 💤 beats to sleep/chill to",
    url: "https://www.youtube.com/watch?v=JD-kMIpDfnY",
    author: "Lofi Girl",
  },
  {
    id: "E2vONfzoyRI",
    title: "jazz lofi radio 🎷 beats to chill/study to",
    url: "https://www.youtube.com/watch?v=E2vONfzoyRI",
    author: "Lofi Girl",
  },
  {
    id: "1Tl2FtV06qo",
    title: "asian lofi radio ⛩️ beats to relax/study to",
    url: "https://www.youtube.com/watch?v=1Tl2FtV06qo",
    author: "Lofi Girl",
  },
]

// Earlier default channels, by video id and the title they were saved under.
// They're dead or were mislabelled; null drops one, a string corrects the title.
// Only entries still carrying the old default title are touched, so a video a
// user added themselves is left alone.
const RETIRED_DEFAULTS: Record<string, { oldTitles: string[]; fix: string | null }> = {
  jfKfPfyJRdk: { oldTitles: ["lofi hip hop radio - beats to relax/study to"], fix: null },
  "rUxyKA_-grg": { oldTitles: ["lofi hip hop radio - beats to sleep/chill to"], fix: null },
  lP26UCnoH9s: { oldTitles: ["coffee shop radio // 24/7 lofi hip-hop beats"], fix: null },
  "1-xGerv5FOk": { oldTitles: ["Lofi Music for Studying, Relaxing, and Gaming"], fix: null },
  zFhfksjf_mY: {
    oldTitles: ["Japanese Lofi Radio 24/7 - lofi hip hop beats to relax/study to"],
    fix: "Lazy Sunday 💤 [lofi hip hop]",
  },
  "4xDzrJKXOOY": {
    oldTitles: ["24/7 lofi hip hop radio - beats to study/relax/game to", "synthwave radio - beats to chill/game to"],
    fix: "synthwave radio 🌌 beats to chill/game to",
  },
}

const videoId = (url: string) => url.match(/(?:v=|youtu\.be\/)([\w-]{11})/)?.[1] ?? ""

export function tidyRetiredDefaults<T extends { title: string; url: string }>(list: T[]): T[] {
  return list.flatMap((item) => {
    const retired = RETIRED_DEFAULTS[videoId(item.url)]
    if (!retired || !retired.oldTitles.includes(item.title)) return [item]
    return retired.fix ? [{ ...item, title: retired.fix }] : []
  })
}

export const BREAK_QUOTES = [
  "Rest is productive.",
  "Breathe. Reset. Continue.",
  "Your mind needs this pause.",
  "Progress includes rest.",
  "Recharge to excel.",
  "Small breaks, big gains.",
  "Step back to move forward.",
  "Your best work needs rest.",
]

export const BREAK_ACTIVITIES = [
  "Stretch your arms and shoulders",
  "Take 5 deep breaths",
  "Look away from your screen",
  "Drink some water",
  "Walk around for a moment",
  "Do some neck rolls",
  "Close your eyes and relax",
  "Step outside if possible",
]
