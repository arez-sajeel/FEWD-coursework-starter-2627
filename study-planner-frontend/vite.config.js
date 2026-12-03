import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The browser talks only to Vite, which forwards /api to the Express server, so requests are
// same-origin and no CORS is involved: in development (`npm run dev`, port 5173) and when
// previewing the production build (`npm run preview`, port 4173). A deployed build uses
// VITE_API_URL instead (see src/services/api.js).
const apiProxy = {
  "/api": "http://localhost:3000",
};

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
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
