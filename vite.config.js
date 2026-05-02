import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "notification_app_fe_folder",
  plugins: [react()],
  server: {
    proxy: {
      "/evaluation-service": {
        target: "http://20.207.122.201",
        changeOrigin: true,
        secure: false
      }
    }
  },
  preview: {
    proxy: {
      "/evaluation-service": {
        target: "http://20.207.122.201",
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    outDir: "dist",
    emptyOutDir: true
  }
});
