import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "raw.communitydragon.org" },
      { hostname: "cdn.merakianalytics.com" },
    ],
  },
}

export default nextConfig
