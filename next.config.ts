import type { NextConfig } from "next";

const csp = [
  "default-src 'self'",
  "img-src 'self' https://cdn.imweb.me https://www.contestkorea.com https://tile.openstreetmap.org data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "connect-src 'self' https://tile.openstreetmap.org blob:",
  "worker-src 'self' blob:",
  "child-src 'self' blob: https://docs.google.com https://drive.google.com https://accounts.google.com",
  "frame-src 'self' https://view.officeapps.live.com https://docs.google.com https://drive.google.com https://accounts.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.imweb.me",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          {
            key: "Content-Security-Policy",
            value: csp,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
