import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the browser talks only to Vite (port 5173); Vite forwards /api to the
// Express server, so requests are same-origin and no CORS is involved. A deployed build
// uses VITE_API_URL instead (see src/services/api.js).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
  test: {
    environment: "jsdom",
    // UK time, so the tests around the clocks changing (late March, late October) are real.
    env: { TZ: "Europe/London" },
    // The page tests type and click through whole flows with user-event. With every test file
    // running in parallel, some took just over Vitest's default 5 seconds on slower machines.
    testTimeout: 15000,
    setupFiles: ["./src/test/setup.js"],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
