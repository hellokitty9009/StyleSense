import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { crx } from "@crxjs/vite-plugin";

const manifest = {
  manifest_version: 3 as const,
  name: "StyleSense Studio",
  version: "1.0.0",
  description: "AI-powered fashion analysis - check if clothes fit your style before you buy",
  permissions: ["activeTab", "storage", "sidePanel", "contextMenus", "tabs"] as const,
  host_permissions: [
    "https://*.myntra.com/*",
    "https://*.amazon.in/*",
    "https://*.flipkart.com/*",
    "https://*.ajio.com/*",
    "https://*.nykaa.com/*",
  ],
  action: {
    default_popup: "src/extension/popup/index.html",
    default_icon: {
      "16": "src/extension/icons/icon16.png",
      "48": "src/extension/icons/icon48.png",
      "128": "src/extension/icons/icon128.png",
    },
  },
  icons: {
    "16": "src/extension/icons/icon16.png",
    "48": "src/extension/icons/icon48.png",
    "128": "src/extension/icons/icon128.png",
  },
  background: {
    service_worker: "src/extension/background/background.ts",
    type: "module" as const,
  },
  content_scripts: [
    {
      matches: [
        "https://*.myntra.com/*",
        "https://*.amazon.in/*",
        "https://*.flipkart.com/*",
        "https://*.ajio.com/*",
        "https://*.nykaa.com/*",
      ],
      js: ["src/extension/content/content.ts"],
    },
  ],
  side_panel: {
    default_path: "src/extension/sidepanel/index.html",
  },
  // Allow web app to send messages to extension (for auth sync)
  externally_connectable: {
    matches: [
      "https://lcyrekgdtrkavfsfaeew.lovable.app/*",
      "https://*.lovable.app/*",
      "http://localhost:8080/*",
      "http://localhost:5173/*",
    ],
  },
};

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist-extension",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: "src/extension/background/background.ts",
      },
    },
  },
});
