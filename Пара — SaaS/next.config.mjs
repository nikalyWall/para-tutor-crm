export default {
  async redirects() {
    return [{ source: "/index.html", destination: "/", permanent: false }];
  },
  async rewrites() {
    return [{ source: "/film", destination: "/film.html" }];
  },
  htmlLimitedBots: /.*/,
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};
