/*
 * 로컬 개발 서버의 편집 API(server/contentAdminPlugin.ts)를 임시 폴더에 대고 확인합니다.
 * 저장소의 content 폴더는 건드리지 않습니다.
 */
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ADMIN_API, ADMIN_HEADER, contentAdminPlugin, createContentAdminHandler, isLocalRequest, readContentSnapshot, writeContentChanges } from "../../../server/contentAdminPlugin";
import { localDevStore } from "./store";

let root = "";
let server: http.Server | null = null;

const write = (file: string, text: string) => {
  const absolute = path.join(root, file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, text, "utf8");
};
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

const PROFILE = '{\n  "name": "가나다"\n}\n';
const SAMPLE = "---\r\nslug: sample\r\n---\r\n\r\n본문\r\n";

/** 편집 API 를 이 컴퓨터의 빈 포트에 띄웁니다 (개발 서버가 /__admin/api 아래에 붙이는 것과 같은 처리기). */
async function listen(): Promise<number> {
  const handler = createContentAdminHandler(root);
  server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>(resolve => server!.listen(0, "127.0.0.1", resolve));
  return (server.address() as AddressInfo).port;
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "content-admin-"));
  write("content/profile.json", PROFILE);
  write("content/starred.json", "[]\n");
  write("content/notes.txt", "편집 대상이 아닌 파일");
  write("content/knowledge/catalog.json", `${JSON.stringify({ sources: [{ id: "site", files: ["README.md", "docs/editing.md", "../outside.txt", "server/index.ts"] }] }, null, 2)}\n`);
  write("content/projects/sample.mdx", SAMPLE);
  write("README.md", "# 읽어보기\n");
  write("server/index.ts", "export {};\n");
});

afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise(resolve => server!.close(resolve));
  }
  server = null;
  fs.rmSync(root, { recursive: true, force: true });
});

describe("content snapshot", () => {
  it("reads the content files as they are and marks generated ones read only", () => {
    const snapshot = readContentSnapshot(root);
    expect(snapshot.files.map(file => [file.path, file.editable])).toEqual([
      ["content/knowledge/catalog.json", true],
      ["content/profile.json", true],
      ["content/projects/sample.mdx", true],
      ["content/starred.json", false],
    ]);
    expect(snapshot.files.find(file => file.path === "content/projects/sample.mdx")?.text).toBe(SAMPLE);
  });

  it("reads only the reference files that exist and that the path rule allows", () => {
    expect(readContentSnapshot(root).reference).toEqual([{ path: "README.md", text: "# 읽어보기\n" }]);
  });
});

describe("writing changes", () => {
  it("writes each change byte for byte, and can create a file in an existing folder", () => {
    const profile = '{\r\n  "name": "라마바"\r\n}\r\n';
    const created = "---\nslug: new-one\n---\n";
    expect(
      writeContentChanges(root, [
        { path: "content/profile.json", text: profile },
        { path: "content/projects/new-one.mdx", text: created },
      ])
    ).toEqual({ saved: ["content/profile.json", "content/projects/new-one.mdx"] });
    expect(read("content/profile.json")).toBe(profile);
    expect(read("content/projects/new-one.mdx")).toBe(created);
  });

  it("writes nothing when any change in the request is refused", () => {
    const good = { path: "content/profile.json", text: '{\n  "name": "바뀜"\n}\n' };
    for (const bad of [
      { path: "content/starred.json", text: "[]\n" },
      { path: "content/../package.json", text: "{}\n" },
      { path: "package.json", text: "{}\n" },
      { path: "content/notes.txt", text: "글" },
      { path: "content/profile.json", text: "{ broken" },
      { path: "content/projects/sample.mdx", text: "머리말 없는 글" },
      // 폴더가 없는 자리에는 만들지 않습니다.
      { path: "content/i18n/en.json", text: "{}\n" },
    ]) {
      expect(() => writeContentChanges(root, [good, bad]), bad.path).toThrow();
      expect(read("content/profile.json"), bad.path).toBe(PROFILE);
    }
    expect(() => writeContentChanges(root, [])).toThrow("저장할 변경이 없습니다");
    expect(() => writeContentChanges(root, { path: "content/profile.json", text: "{}" })).toThrow("저장할 변경이 없습니다");
    expect(fs.existsSync(path.join(root, "package.json"))).toBe(false);
    expect(fs.existsSync(path.join(root, "content/i18n"))).toBe(false);
  });
});

describe("local request check", () => {
  const request = (remoteAddress: string, headers: Record<string, string>) => ({ headers, socket: { remoteAddress } }) as unknown as Parameters<typeof isLocalRequest>[0];

  it("accepts a page opened on this computer", () => {
    expect(isLocalRequest(request("127.0.0.1", { host: "localhost:3000" }))).toBe(true);
    expect(isLocalRequest(request("::ffff:127.0.0.1", { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }))).toBe(true);
    expect(isLocalRequest(request("::1", { host: "[::1]:3000", origin: "http://localhost:3000" }))).toBe(true);
  });

  it("refuses another device, another host name and a page from another site", () => {
    // 개발 서버는 같은 네트워크에도 열려 있습니다 (vite --host).
    expect(isLocalRequest(request("192.168.0.20", { host: "192.168.0.5:3000" }))).toBe(false);
    expect(isLocalRequest(request("192.168.0.20", { host: "localhost:3000" }))).toBe(false);
    expect(isLocalRequest(request("127.0.0.1", { host: "192.168.0.5:3000" }))).toBe(false);
    expect(isLocalRequest(request("127.0.0.1", { host: "evil.example" }))).toBe(false);
    expect(isLocalRequest(request("127.0.0.1", { host: "localhost:3000", origin: "https://evil.example" }))).toBe(false);
    expect(isLocalRequest(request("127.0.0.1", { host: "localhost:3000", origin: "null" }))).toBe(false);
    expect(isLocalRequest(request("127.0.0.1", {}))).toBe(false);
  });
});

describe("edit API over HTTP", () => {
  interface Reply {
    status: number;
    body: { error?: string; saved?: string[]; files?: { path: string }[] };
  }

  function call(port: number, method: string, route: string, headers: Record<string, string> = {}, body?: string): Promise<Reply> {
    return new Promise((resolve, reject) => {
      const req = http.request({ host: "127.0.0.1", port, path: route, method, headers }, res => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) as Reply["body"] }));
      });
      req.on("error", reject);
      req.end(body);
    });
  }

  const admin = { [ADMIN_HEADER]: "1" };
  const json = { ...admin, "content-type": "application/json" };

  it("serves the files only to the editor page on this computer", async () => {
    const port = await listen();
    expect((await call(port, "GET", "/files")).status).toBe(403);
    expect((await call(port, "GET", "/files", { ...admin, host: "192.168.0.5:3000" })).status).toBe(403);
    expect((await call(port, "GET", "/files", { ...admin, origin: "https://evil.example" })).status).toBe(403);

    const reply = await call(port, "GET", "/files?now=1", admin);
    expect(reply.status).toBe(200);
    expect(reply.body.files?.map(file => file.path)).toContain("content/profile.json");
  });

  it("saves a JSON request and refuses anything else", async () => {
    const port = await listen();
    const changes = JSON.stringify({ changes: [{ path: "content/profile.json", text: '{\n  "name": "바뀜"\n}\n' }] });

    expect((await call(port, "POST", "/save", { ...admin, "content-type": "text/plain" }, changes)).status).toBe(415);
    expect((await call(port, "POST", "/save", { "content-type": "application/json" }, changes)).status).toBe(403);
    expect(read("content/profile.json")).toBe(PROFILE);

    const saved = await call(port, "POST", "/save", json, changes);
    expect(saved).toEqual({ status: 200, body: { saved: ["content/profile.json"] } });
    expect(read("content/profile.json")).toBe('{\n  "name": "바뀜"\n}\n');

    const refused = await call(port, "POST", "/save", json, JSON.stringify({ changes: [{ path: "content/../package.json", text: "{}" }] }));
    expect(refused.status).toBe(400);
    expect(refused.body.error).toContain("편집할 수 없는 경로");
    expect((await call(port, "POST", "/save", json, "{ broken")).status).toBe(400);
    expect((await call(port, "GET", "/save", admin)).status).toBe(404);
    expect((await call(port, "DELETE", "/files", admin)).status).toBe(404);
  });
});

describe("editor side of the storage (localDevStore)", () => {
  it("loads and saves through the same API, and passes on the reason a save was refused", async () => {
    const port = await listen();
    const realFetch = globalThis.fetch;
    // 편집 화면은 같은 주소의 /__admin/api 를 부릅니다. 여기서는 그 요청을 시험용 서버로 보냅니다.
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => realFetch(`http://127.0.0.1:${port}${String(input).slice(ADMIN_API.length)}`, init)) as typeof fetch;
    try {
      const snapshot = await localDevStore.load();
      expect(snapshot.files.map(file => [file.path, file.editable])).toContainEqual(["content/starred.json", false]);
      expect(snapshot.reference.map(file => file.path)).toEqual(["README.md"]);

      const text = '{\n  "name": "바뀜"\n}\n';
      await expect(localDevStore.save([{ path: "content/profile.json", text }])).resolves.toEqual({ saved: ["content/profile.json"] });
      expect(read("content/profile.json")).toBe(text);
      await expect(localDevStore.save([{ path: "content/starred.json", text: "[]\n" }])).rejects.toThrow("편집할 수 없는 경로");
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

describe("vite plugin", () => {
  it("is applied to the dev server only, never to a build", () => {
    expect(contentAdminPlugin(root).apply).toBe("serve");
  });
});
