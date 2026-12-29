/*
 * 포트폴리오 PDF 만들기. 사이트를 임시 폴더에 빌드하고 /print 를 Chrome 으로 인쇄합니다.
 *   pnpm pdf                    client/public/portfolio.pdf 를 새로 만듭니다
 *   pnpm pdf --blind <파일>     개인 정보를 뺀 판을 만듭니다. 저장소 밖의 경로를 줍니다
 * Chrome 을 찾지 못하면 CHROME_PATH 에 실행 파일의 경로를 넣습니다.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { build, preview } from "vite";

const root = path.join(import.meta.dirname, "..");
const blindAt = process.argv.indexOf("--blind");
const blind = blindAt > 0;
if (blind && !process.argv[blindAt + 1]) throw new Error("--blind 뒤에 저장할 파일을 적어 주세요");
const output = blind ? path.resolve(process.argv[blindAt + 1]) : path.join(root, "client/public/portfolio.pdf");

const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find(file => file && fs.existsSync(file));
if (!chrome) throw new Error("Chrome 을 찾지 못했습니다. CHROME_PATH 를 지정해 주세요");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "portfolio-pdf-"));
const outDir = path.join(work, "site");
await build({ logLevel: "warn", build: { outDir, emptyOutDir: true } });
const server = await preview({ logLevel: "warn", build: { outDir }, preview: { port: 4190, host: "127.0.0.1", open: false } });

try {
  const { port } = server.httpServer.address();
  // 같은 프로세스의 미리보기 서버가 응답해야 하므로 기다리는 동안 막지 않는 방식으로 부릅니다.
  await promisify(execFile)(
    chrome,
    [
      "--headless=new",
      `--user-data-dir=${path.join(work, "profile")}`,
      "--no-first-run",
      "--no-pdf-header-footer",
      "--virtual-time-budget=20000",
      `--print-to-pdf=${output}`,
      `http://127.0.0.1:${port}/print${blind ? "?blind=1" : ""}`,
    ],
    { timeout: 90_000 }
  );
} finally {
  await server.close();
  fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

// 콘텐츠를 고치고 PDF 를 다시 만들지 않은 채 올리는 일을 테스트가 잡을 수 있게 콘텐츠의 해시를 남깁니다.
if (!blind) {
  const content = fs.readFileSync(path.join(root, "content/portfolio.json"), "utf8").replaceAll("\r\n", "\n");
  fs.writeFileSync(path.join(root, "scripts/portfolio-pdf.sha256"), `${createHash("sha256").update(content).digest("hex")}\n`);
}
console.log(`${output} (${fs.statSync(output).size.toLocaleString()}바이트)`);
process.exit(0);
