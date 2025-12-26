import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { crx } from "@crxjs/vite-plugin";
import manifest from "./src/extension/manifest.json";

// https://vitejs.dev/config/
export default defineConfig({
  root: "src/extension",
  plugins: [react(), crx({ manifest })],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // When Vite root is src/extension, outDir is relative to that folder.
    // We want dist-extension at the project root.
    outDir: "../../dist-extension",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: path.resolve(__dirname, "src/extension/popup/index.html"),
        sidepanel: path.resolve(__dirname, "src/extension/sidepanel/index.html"),
      },
    },
  },
});
