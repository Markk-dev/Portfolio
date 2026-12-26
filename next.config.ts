import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@pkmn/sim"],
  poweredByHeader: false,
  // links to the old portfolio's project pages keep working
  redirects: async () =>
    Object.entries({ brewcode: "brewcode", solaris: "solaris", project1: "temet", bloom: "casttalk" }).map(([from, to]) => ({
      source: `/work/${from}`,
      destination: `/projects#${to}`,
      permanent: true,
    })),
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

export default config;
