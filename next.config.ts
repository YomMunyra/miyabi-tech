import type { NextConfig } from "next";

// Conservative security headers applied to every response (Phase 10
// hardening). A Content-Security-Policy is deliberately NOT set: Next.js
// injects inline scripts/styles, so a strict CSP would break the app — a
// permissive one would add little, so it is deferred until the app is
// verified against one.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
