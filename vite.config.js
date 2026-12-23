import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The Lab's own rules. Previews carry stricter ones of their own (src/core/bundle.js).
// frame-src 'none' is what stops a previewed page from sending its frame to another site.
const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https:", "style-src 'self' 'unsafe-inline' https: data:",
  "img-src 'self' data: blob: https:", "media-src 'self' data: blob: https:", "font-src 'self' data: https:", "connect-src 'self' data: blob: https: wss:",
  "worker-src 'self' blob: data:", "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: "csp",
    apply: "build",
    transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
  }],
  build: { target: "es2022", chunkSizeWarningLimit: 5000 },
  worker: { format: "es" },
});
