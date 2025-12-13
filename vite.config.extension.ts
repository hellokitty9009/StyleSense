import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./src/extension/manifest.json";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    crx({ manifest }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist-extension",
    rollupOptions: {
      input: {
        popup: path.resolve(__dirname, "src/extension/popup/index.html"),
        sidepanel: path.resolve(__dirname, "src/extension/sidepanel/index.html"),
      },
    },
  },
});
