/// <reference types="vitest/config" />
import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // 로컬 개발 서버에서 실서버 데이터를 볼 때: VITE_API_BASE=/api-proxy 로 띄우면 브라우저는 같은 주소로만 요청하고(CORS 없음) 여기서 실서버로 넘긴다.
  server: {
    proxy: {
      "/api-proxy": {
        target: "https://tyange.com", changeOrigin: true, rewrite: (p) => p.replace(/^\/api-proxy/, "/api/cms"),
        // 브라우저가 POST에 붙이는 Origin(개발 서버 주소)을 서버 CORS가 거절하므로 떼고 넘긴다.
        configure: (proxy) => { proxy.on("proxyReq", (req) => { req.removeHeader("origin"); }); },
      },
    },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
