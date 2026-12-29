import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function offlineTrackerWorker(): Plugin {
  return {
    name: "offline-tracker-worker",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter(name => /^assets\/.*\.(js|css|woff2?)$/.test(name)).sort();
      const worker = readFileSync(new URL("./scripts/tracker-worker.js", import.meta.url), "utf8");
      const version = createHash("sha256").update(JSON.stringify(assets)).update(worker).digest("hex").slice(0, 16);
      this.emitFile({
        type: "asset",
        fileName: "tracker-worker.js",
        source: `const SHELL_CACHE = ${JSON.stringify("laurdo-tracker-shell-" + version)};
const SHELL_FILES = ${JSON.stringify(["/index.html", ...assets.map(name => "/" + name)])};
${worker}`,
      });
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), react(), offlineTrackerWorker()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
