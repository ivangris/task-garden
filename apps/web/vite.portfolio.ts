import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "portfolio",
  base: "./",
  publicDir: false,
  envDir: false,
  envPrefix: "PORTFOLIO_PUBLIC_",
  build: { sourcemap: false, modulePreload: false },
  plugins: [
    react(),
    {
      name: "portfolio-boundary",
      generateBundle() {
        for (const id of this.getModuleIds()) {
          const path = id.replaceAll("\\", "/");
          if (path.includes("/node_modules/")) continue;
          if (path.includes("/apps/web/src/") && !/\/components\/ui\/TourHint\.(tsx|css)$/.test(path)
            && !/\/features\/garden\/(SpringLife\.tsx|sunstone\.css|asset-manifest\.json)$/.test(path)) {
            this.error("Private runtime module in portfolio: " + id);
          }
        }
      },
    },
  ],
});
