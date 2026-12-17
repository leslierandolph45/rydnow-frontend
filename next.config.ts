import type { NextConfig } from "next";

// Preferred: set NEXT_PUBLIC_API_URL and the browser calls Django directly (src/lib/api.ts);
// the backend must then list this site in CORS_ALLOWED_ORIGINS. Fallback when it is unset:
// the app calls its own origin (/api/...) and the rewrites below forward those requests to
// RYDNOW_API_ORIGIN, so the browser needs no CORS.
const apiOrigin = (process.env.RYDNOW_API_ORIGIN || "http://127.0.0.1:8000").trim().replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Lets the demo build live beside the real one (NEXT_DIST_DIR=.next-demo).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Django URLs end in '/'; keep them as-is.
  skipTrailingSlashRedirect: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // Play Console and older links use /privacy; the policy lives at /privacy-policy.
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      { source: "/privacy/", destination: "/privacy-policy", permanent: true },
    ];
  },
  async rewrites() {
    return [
      // Regex form keeps trailing slashes intact; the ":path*/" form broke on Render.
      { source: "/api/:path(.*)", destination: `${apiOrigin}/api/:path` },
      { source: "/media/:path(.*)", destination: `${apiOrigin}/media/:path` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Location for pickup / live tracking, camera for document + selfie photos.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
