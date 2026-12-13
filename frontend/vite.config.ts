import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { z } from "zod";

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), "API_PROXY_TARGET");
  const target = z
    .url({ protocol: /^https?$/ })
    .default("http://127.0.0.1:3000")
    .safeParse(API_PROXY_TARGET);

  if (!target.success) {
    throw new Error("API_PROXY_TARGET must be an HTTP or HTTPS URL.");
  }

  const apiProxy = {
    target: target.data,
    changeOrigin: true,
    ws: true,
  };

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": apiProxy },
    },
    preview: {
      host: "127.0.0.1",
      strictPort: true,
      proxy: { "/api": apiProxy },
    },
    test: { environment: "jsdom" },
  };
});
