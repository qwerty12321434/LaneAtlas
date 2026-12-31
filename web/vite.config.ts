import { fileURLToPath } from "node:url";
import { dataset } from "./server.mjs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [
    {
      name: "local-data",
      configureServer(server) {
        server.middlewares.use(dataset);
      },
    },
    react(),
    tailwind(),
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
