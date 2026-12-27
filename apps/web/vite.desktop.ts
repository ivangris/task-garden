import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Package only the private app, without developer .env files or hosted client credentials.
export default defineConfig({
  plugins: [react()],
  envDir: false,
  envPrefix: "DESKTOP_UNUSED_",
  define: {
    "import.meta.env.VITE_DESKTOP": "true",
    "import.meta.env.VITE_API_BASE_URL": JSON.stringify("/api"),
    "import.meta.env.VITE_API_AUTH_TOKEN": "undefined",
  },
  publicDir: false,
});
