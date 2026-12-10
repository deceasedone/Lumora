import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Only for the Docker image. Standalone output symlinks the traced
  // dependency tree, which Windows refuses without Developer Mode, and Vercel
  // packages its own output anyway — so keep it opt-in.
  ...(process.env.BUILD_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  // Serving the API same-origin keeps the refresh cookie first-party, which
  // Safari requires. Set API_ORIGIN (and NEXT_PUBLIC_API_URL=/api) to enable.
  // Route handlers like /api/get-livekit-token still take priority.
  async rewrites() {
    const origin = process.env.API_ORIGIN?.replace(/\/$/, "")
    if (!origin) return []
    return [{ source: "/api/:path*", destination: `${origin}/api/:path*` }]
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
    ],
  },
}

export default nextConfig
