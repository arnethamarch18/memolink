import { defineConfig } from "vite";
import { resolve } from "node:path";
export default defineConfig({ base: "/", publicDir: "public", build: { outDir: "dist" } });
