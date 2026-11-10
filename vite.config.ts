import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` runs the app on 5173 and the Worker (wrangler dev) on 8787; send /api requests (including
    // Ballpark's WebSockets) there.
    proxy: { "/api": { target: "http://localhost:8787", ws: true } },
  },
});
