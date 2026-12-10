import type { NextConfig } from "next";

/**
 * NEXT_PUBLIC_STATIC=1 이면 GitHub Pages용 정적 사이트로 빌드(out/ 폴더)
 *   NEXT_PUBLIC_BASE_PATH=/저장소이름 (예: /eduinsight)
 * 그 외에는 서버 모드(API 포함)
 */
const isStatic = process.env.NEXT_PUBLIC_STATIC === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = isStatic
  ? { output: "export", basePath, trailingSlash: true, images: { unoptimized: true }, poweredByHeader: false }
  : {
      poweredByHeader: false,
      async headers() {
        return [{
          source: "/:path*",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "X-Frame-Options", value: "DENY" },
          ],
        }];
      },
    };

export default nextConfig;
