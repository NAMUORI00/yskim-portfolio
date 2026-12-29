import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { contentAdminPlugin } from "./server/contentAdminPlugin";

const root = import.meta.dirname;

export default defineConfig({
  // 콘텐츠 편집 API 는 개발 서버에서만 켜집니다. 빌드에는 들어가지 않습니다.
  plugins: [react(), contentAdminPlugin(root)],
  root: path.join(root, "client"),
  resolve: {
    alias: {
      "@": path.join(root, "client/src"),
      "@content": path.join(root, "content"),
    },
  },
  build: {
    outDir: path.join(root, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    fs: { allow: [root] },
  },
});
