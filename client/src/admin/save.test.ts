import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isLocalRequest, readContent, writeContent } from "../../../server/contentAdminPlugin";
import { EN_PATH, KO_PATH, serializeJson } from "./contentFiles";

let root: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "content-admin-"));
  fs.mkdirSync(path.join(root, "content/i18n"), { recursive: true });
  for (const file of [KO_PATH, EN_PATH]) fs.writeFileSync(path.join(root, file), "{}\n");
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe("편집 화면의 저장", () => {
  it("콘텐츠 파일만 고친다", () => {
    const text = serializeJson({ a: 1 });
    expect(writeContent(root, [{ path: KO_PATH, text }])).toEqual({ saved: [KO_PATH] });
    expect(readContent(root).files.map(file => file.text)).toEqual([text, "{}\n"]);
    for (const file of ["package.json", "../out.json", "content/../package.json"])
      expect(() => writeContent(root, [{ path: file, text }])).toThrow("고칠 수 없는 파일");
  });

  it("하나라도 잘못되면 아무것도 쓰지 않는다", () => {
    expect(() =>
      writeContent(root, [
        { path: KO_PATH, text: serializeJson({ a: 1 }) },
        { path: EN_PATH, text: "{" },
      ])
    ).toThrow("JSON 형식이 아닙니다");
    expect(readContent(root).files.map(file => file.text)).toEqual(["{}\n", "{}\n"]);
  });

  it("이 컴퓨터에서 연 페이지의 요청만 받는다", () => {
    const request = (remoteAddress: string, headers: Record<string, string>) => isLocalRequest({ headers, socket: { remoteAddress } } as never);
    expect(request("127.0.0.1", { host: "localhost:3000", origin: "http://localhost:3000" })).toBe(true);
    expect(request("192.168.0.7", { host: "localhost:3000" })).toBe(false);
    expect(request("127.0.0.1", { host: "evil.test" })).toBe(false);
    expect(request("127.0.0.1", { host: "localhost:3000", origin: "https://evil.test" })).toBe(false);
  });
});
