import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Only for the Docker image. Standalone output symlinks the traced
  // dependency tree, which Windows refuses without Developer Mode, and Vercel
  // packages its own output anyway — so keep it opt-in.
  ...(process.env.BUILD_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
    ],
  },
}

export default nextConfig
