import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Emits a self-contained server bundle for the Docker image.
  output: "standalone",
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
    ],
  },
}

export default nextConfig
