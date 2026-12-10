import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const directory = path.dirname(fileURLToPath(import.meta.url));
const previewApi = path.resolve(directory, "previewApi.js");

export default defineConfig({
  plugins: [
    {
      name: "marketing-preview-api",
      enforce: "pre",
      resolveId(source, importer) {
        if (source === "../../services/crmManagement.js" && importer?.endsWith("MarketingPerformancePanel.jsx")) return previewApi;
        return null;
      },
    },
    react(),
  ],
  server: { fs: { allow: [path.resolve(directory, "../..") ] } },
});
