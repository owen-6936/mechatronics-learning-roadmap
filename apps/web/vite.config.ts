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
            manifest: {
              name: "ESP32-S3 Mechatronics Mastery",
              short_name: "Mechatronics",
              description:
                "Offline-first ESP32-S3 mechatronics curriculum, 5-tier testing engine, and FSRS v6 bench companion.",
              theme_color: "#020617",
              background_color: "#020617",
              display: "standalone",
              start_url: "/",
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
