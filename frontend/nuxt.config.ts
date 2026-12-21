export default defineNuxtConfig({
  compatibilityDate: "2026-07-28",
  devtools: { enabled: true },
  css: ["~/assets/css/main.css"],
  routeRules: {
    "/app/bank/callback": {
      ssr: false,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" },
    },
  },
  pages: {
    pattern: "**/*.vue",
  },
  runtimeConfig: {
    public: {
      authMode: "api",
      dataMode: "api",
      apiBaseUrl: "http://localhost:8000/api/v1",
      organizationId: "00000000-0000-0000-0000-000000000001",
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: "ko" },
      title: "Flexible Stay | 한 달부터 시작하는 코리빙",
      link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
      meta: [
        {
          name: "description",
          content:
            "서울의 코리빙 공간을 살펴보고 원하는 기간의 견적을 확인하세요.",
        },
        { name: "theme-color", content: "#176B5B" },
        {
          property: "og:title",
          content: "Flexible Stay | 머무는 기간도, 사는 방식도 유연하게",
        },
        {
          property: "og:description",
          content: "한 달부터 시작하는 유연한 코리빙",
        },
        { property: "og:image", content: "/og.png" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: true,
  },
});
