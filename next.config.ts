import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/api/shared/*/media": ["./public/activity-assets/**/*"] },
  async headers() { return [{source: "/shared/:token", headers: [
    {key:"Cache-Control",value:"private, no-store, max-age=0"},
    {key:"X-Robots-Tag",value:"noindex, nofollow, noarchive"},
    {key:"Referrer-Policy",value:"no-referrer"},
  ]}]; },
};

export default nextConfig;
