import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "./",
  plugins: [
    preact(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Dispensa Smart",
        short_name: "Dispensa",
        description: "Scadenze dei prodotti alimentari, condivise con la famiglia",
        lang: "it",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#F4F8F5",
        theme_color: "#1F9D6B",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png}"],
        globIgnores: ["vendor/**"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            // wasm e modello OCR: scaricati la prima volta che servono, poi disponibili offline
            urlPattern: ({ url }) => url.pathname.includes("/vendor/"),
            handler: "CacheFirst",
            options: { cacheName: "vendor", expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith("openfoodfacts.org") && url.pathname.includes("/images/"),
            handler: "CacheFirst",
            options: { cacheName: "off-images", expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1500 },
});
