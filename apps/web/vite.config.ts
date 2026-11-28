import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(!process.env.VITEST
      ? [
          VitePWA({
            registerType: "autoUpdate",
            includeAssets: [
              "favicon.svg",
              "apple-touch-icon.png",
              "pwa-192x192.png",
              "pwa-512x512.png",
              "pwa-maskable-512x512.png",
            ],
            manifest: {
              id: "/",
              name: "ESP32-S3 Mechatronics Mastery",
              short_name: "ESP32-S3 Bench",
              description:
                "Offline-first ESP32-S3 mechatronics curriculum, 5-tier testing engine, and FSRS v6 bench companion.",
              theme_color: "#020617",
              background_color: "#020617",
              display: "standalone",
              display_override: ["standalone", "minimal-ui"],
              orientation: "any",
              scope: "/",
              start_url: "/",
              categories: ["education", "productivity", "utilities"],
              icons: [
                {
                  src: "pwa-192x192.png",
                  sizes: "192x192",
                  type: "image/png",
                  purpose: "any",
                },
                {
                  src: "pwa-512x512.png",
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "any",
                },
                {
                  src: "pwa-maskable-512x512.png",
                  sizes: "512x512",
                  type: "image/png",
                  purpose: "maskable",
                },
              ],
            },
            workbox: {
              globPatterns: ["**/*.{js,css,html,svg,png,ico,webmanifest}"],
              navigateFallbackDenylist: [/^\/api\//],
            },
          }),
        ]
      : []),
  ],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_DEV_API_TARGET ?? "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./test/setup.ts",
    globals: true,
    exclude: ["e2e/**", "node_modules/**"],
  },
});
