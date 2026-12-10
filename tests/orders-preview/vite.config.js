import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
const directory = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({ root: directory, plugins: [react()], resolve: { alias: [{ find: /.*\/services\/orderManagement\.js$/, replacement: path.resolve(directory, "previewApi.js") }] } });
