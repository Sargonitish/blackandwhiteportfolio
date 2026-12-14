// @ts-check
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import vercel from "@astrojs/vercel";

const useNodeAdapter = process.env.ASTRO_ADAPTER === "node";

export default defineConfig({
  output: "server",
  adapter: useNodeAdapter
    ? node({ mode: "standalone" })
    : vercel(),
  security: {
    checkOrigin: true,
  },
  trailingSlash: "always",
});
