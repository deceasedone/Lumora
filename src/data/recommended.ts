// Hand-picked focus music for the video library's Discover tab. Every entry
// was checked to play in an embedded player (December 2026). 24/7 streams get
// retired over time; the player skips any that stop working.

export const RECOMMENDATION_CATEGORIES = ["Lofi radio", "Deep focus", "Café & jazz", "Ambience"] as const
export type RecommendationCategory = (typeof RECOMMENDATION_CATEGORIES)[number]

export interface Recommendation {
  id: string
  title: string
  author: string
  category: RecommendationCategory
  live?: boolean
}

export const RECOMMENDATIONS: Recommendation[] = [
  { id: "rFZHOHl-L8A", title: "lofi hip hop radio 📚 beats to relax/study to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "JD-kMIpDfnY", title: "lofi hip hop radio 💤 beats to sleep/chill to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "E2vONfzoyRI", title: "jazz lofi radio 🎷 beats to chill/study to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "1Tl2FtV06qo", title: "asian lofi radio ⛩️ beats to relax/study to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "E_XmwjgRLz8", title: "chill guitar radio 🎸 music to study/relax to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "4xDzrJKXOOY", title: "synthwave radio 🌌 beats to chill/game to", author: "Lofi Girl", category: "Lofi radio", live: true },
  { id: "lTRiuFIWV54", title: "1 A.M Study Session 📚 [lofi hip hop]", author: "Lofi Girl", category: "Lofi radio" },
  { id: "qGohtGC5Rtk", title: "Study With Me 📚 Pomodoro", author: "Lofi Girl", category: "Deep focus", live: true },
  { id: "oPVte6aMprI", title: "Deep Focus - Music For Studying, Concentration and Work", author: "Quiet Quest - Study Music", category: "Deep focus" },
  { id: "0w80F8FffQ4", title: "Zero Distractions - Coding Music for Deep Focus", author: "Cosmic Hippo", category: "Deep focus" },
  { id: "N0snMcR6aaA", title: "relaxing piano radio 🎹 calm music to focus to", author: "Lofi Girl", category: "Deep focus", live: true },
  { id: "jXAEIWcGXwE", title: "classical music radio 🎻 relaxing songs to read/study to", author: "Lofi Girl", category: "Deep focus", live: true },
  { id: "WPni755-Krg", title: "Study Music Alpha Waves: Relaxing Studying Music, Brain Power, Focus Concentration Music, ☯161", author: "Yellow Brick Cinema - Relaxing Music", category: "Deep focus" },
  { id: "sjkrrmBnpGE", title: "Ambient Study Music To Concentrate - 4 Hours of Music for Studying, Concentration and Memory", author: "Quiet Quest - Study Music", category: "Deep focus" },
  { id: "A8jDx9TLMQc", title: "relaxing jazz music 🌹 cozy radio to study/chill to", author: "Lofi Girl", category: "Café & jazz", live: true },
  { id: "pfx4r7_WdP8", title: "Relaxing Jazz in Corner Coffee Shop For Happy Morning", author: "Cozy Outdoor Jazz", category: "Café & jazz" },
  { id: "ELdgdT0HK4s", title: "4K Cozy Coffee Shop with Smooth Jazz Music & Rain Sounds for Relaxing, Studying and Working", author: "Coffee Shop Vibes", category: "Café & jazz" },
  { id: "VF8GsHSAVAc", title: "London Coffee Shop Jazz Ambience ☕ Rain Sounds & Smooth Jazz Piano for Relaxing and Focus", author: "Indoor Coffee Shop", category: "Café & jazz" },
  { id: "k_MK7e8zhAA", title: "Soft Morning Jazz at Autumn Coffee Shop Ambience 🍂Smooth Piano Jazz Music for Working", author: "Cafe Jazz Vibes", category: "Café & jazz" },
  { id: "-OekvEFm1lo", title: "gentle rain ambience 🌧 cozy sound to chill to", author: "Lofi Girl", category: "Ambience", live: true },
  { id: "q_4KI-ChIIs", title: "fireplace ambience 🔥 cozy sound to chill to", author: "Lofi Girl", category: "Ambience", live: true },
  { id: "KDJjrRVik5o", title: "Heavy Rain In Victorian London", author: "Ambient Renders", category: "Ambience" },
  { id: "xORCbIptqcc", title: "sleep ambient music 💤 relaxing radio to fall asleep to", author: "Lofi Girl", category: "Ambience", live: true },
  { id: "f_uSeNs1s2s", title: "Peaceful Nights: Snowfall & Crackling Fireplace Ambiance for Deep Sleep 😴 Cozy Up in Warmth", author: "Sound of Winter", category: "Ambience" },
]

export const recommendationUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
