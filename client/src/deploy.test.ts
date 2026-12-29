import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(file, "utf8");
const html = read("client/index.html");
const policy = Object.fromEntries(
  read("client/public/_headers")
    .match(/Content-Security-Policy: (.+)/)![1]
    .split(";")
    .map(rule => rule.trim().split(/\s+/))
    .map(([name, ...sources]) => [name, sources])
);

describe("배포 파일", () => {
  it("밖에서 온 스크립트는 막고, 쓰는 스타일과 글꼴의 주소는 연다", () => {
    expect(policy["script-src"]).toEqual(["'self'"]);
    const sheets = [...(html + read("client/src/print/print.css")).matchAll(/https:\/\/[^"')\s]+\.css/g)].map(([url]) => new URL(url).origin);
    expect(sheets.length).toBeGreaterThan(0);
    for (const origin of sheets) {
      expect(policy["style-src"]).toContain(origin);
      expect(policy["font-src"]).toContain(origin);
    }
    const avatar = (JSON.parse(read("content/portfolio.json")) as { profile: { avatar: string } }).profile.avatar;
    expect(policy["img-src"]).toContain(new URL(avatar).origin);
  });

  it("index.html 이 부르는 그림이 있다", () => {
    const files = [...html.matchAll(/(?:href|content)="(?:https:\/\/namuori\.net)?\/([\w-]+\.(?:svg|png))"/g)].map(([, file]) => file);
    expect(files).toContain("og.png");
    expect(files).toContain("favicon.svg");
    expect(files.filter(file => !existsSync(`client/public/${file}`))).toEqual([]);
  });

  it("PDF 가 지금 콘텐츠로 만든 것이다 (고친 뒤에는 pnpm pdf)", () => {
    const content = read("content/portfolio.json").replaceAll("\r\n", "\n");
    expect(read("scripts/portfolio-pdf.sha256").trim()).toBe(createHash("sha256").update(content).digest("hex"));
    expect(statSync("client/public/portfolio.pdf").size).toBeGreaterThan(100_000);
  });
});
