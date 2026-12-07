/*
 * 로컬 개발 서버 전용 콘텐츠 편집 API (/admin 화면이 씁니다).
 *   GET  /__admin/api/files  content 폴더의 파일과, 근거 문장을 찾을 때 읽는 저장소 파일
 *   POST /__admin/api/save   { changes: [{ path, text }] } 를 content 폴더에 씁니다
 * vite.config.ts 에서 개발 서버(serve)에만 붙습니다. 빌드 결과물과 배포 서버에는 들어가지 않습니다.
 * 개발 서버가 같은 네트워크에도 열려 있으므로(vite --host), 이 컴퓨터의 브라우저에서 온 요청만 받습니다.
 */
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { changeProblem, isContentPath, isEditablePath, isReferencePath, type ContentFile } from "../client/src/admin/contentFiles";

export const ADMIN_API = "/__admin/api";
export const ADMIN_HEADER = "x-content-admin";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function walk(dir: string, base: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relative = `${base}/${entry.name}`;
    if (entry.isDirectory()) walk(path.join(dir, entry.name), relative, out);
    else if (entry.isFile()) out.push(relative);
  }
}

export interface ContentSnapshot {
  files: (ContentFile & { editable: boolean })[];
  reference: ContentFile[];
}

/** content 폴더의 파일과 읽기 전용 참고 파일을 읽습니다. */
export function readContentSnapshot(root: string): ContentSnapshot {
  const paths: string[] = [];
  walk(path.join(root, "content"), "content", paths);
  const files = paths
    .filter(isContentPath)
    .sort()
    .map(file => ({ path: file, text: fs.readFileSync(path.join(root, file), "utf8"), editable: isEditablePath(file) }));

  const reference: ContentFile[] = [];
  const catalog = files.find(file => file.path === "content/knowledge/catalog.json");
  if (catalog) {
    let wanted: string[] = [];
    try {
      const sources = (JSON.parse(catalog.text) as { sources?: { files?: unknown }[] }).sources ?? [];
      wanted = sources.flatMap(source => (Array.isArray(source.files) ? source.files.filter((file): file is string => typeof file === "string") : []));
    } catch {
      wanted = [];
    }
    for (const file of Array.from(new Set(wanted)).sort()) {
      if (!isReferencePath(file)) continue;
      const absolute = path.join(root, file);
      if (fs.existsSync(absolute)) reference.push({ path: file, text: fs.readFileSync(absolute, "utf8") });
    }
  }
  return { files, reference };
}

/** 검사를 통과한 변경만 씁니다. 하나라도 문제가 있으면 아무것도 쓰지 않습니다. */
export function writeContentChanges(root: string, changes: unknown): { saved: string[] } {
  if (!Array.isArray(changes) || changes.length === 0) throw new Error("저장할 변경이 없습니다");
  if (changes.length > 80) throw new Error("한 번에 저장할 수 있는 파일 수를 넘었습니다");
  for (const change of changes) {
    const problem = changeProblem(change);
    if (problem) throw new Error(problem);
  }
  const contentRoot = path.resolve(root, "content") + path.sep;
  const targets = (changes as ContentFile[]).map(change => {
    const absolute = path.resolve(root, change.path);
    if (!absolute.startsWith(contentRoot)) throw new Error(`content 폴더 밖의 경로입니다: ${change.path}`);
    if (!fs.existsSync(path.dirname(absolute))) throw new Error(`폴더가 없습니다: ${change.path}`);
    return { ...change, absolute };
  });
  for (const target of targets) fs.writeFileSync(target.absolute, target.text, "utf8");
  return { saved: targets.map(target => target.path) };
}

function hostName(value: string | undefined): string {
  if (!value) return "";
  try {
    return new URL(`http://${value}`).hostname;
  } catch {
    return "";
  }
}

/** 이 컴퓨터에서 연 페이지의 요청인지 봅니다. */
export function isLocalRequest(req: Pick<IncomingMessage, "headers" | "socket">): boolean {
  const remote = req.socket.remoteAddress ?? "";
  const loopback = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  if (!loopback) return false;
  if (!LOCAL_HOSTS.has(hostName(req.headers.host))) return false;
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (!LOCAL_HOSTS.has(new URL(origin).hostname)) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("요청이 너무 큽니다"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** connect 미들웨어. /__admin/api 아래에 붙여 씁니다 (req.url 은 그 뒤의 경로). */
export function createContentAdminHandler(root: string) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const route = (req.url ?? "").split("?")[0];
    if (!isLocalRequest(req)) return send(res, 403, { error: "이 컴퓨터의 브라우저에서만 쓸 수 있습니다" });
    if (req.headers[ADMIN_HEADER] !== "1") return send(res, 403, { error: "편집 화면에서 보낸 요청이 아닙니다" });
    try {
      if (req.method === "GET" && route === "/files") return send(res, 200, readContentSnapshot(root));
      if (req.method === "POST" && route === "/save") {
        if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) return send(res, 415, { error: "JSON 요청만 받습니다" });
        const payload = JSON.parse(await readBody(req)) as { changes?: unknown };
        return send(res, 200, writeContentChanges(root, payload.changes));
      }
      return send(res, 404, { error: "없는 경로입니다" });
    } catch (error) {
      return send(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}

export function contentAdminPlugin(root: string): Plugin {
  return {
    name: "content-admin",
    apply: "serve",
    configureServer(server) {
      const handler = createContentAdminHandler(root);
      server.middlewares.use(ADMIN_API, (req, res) => void handler(req, res));
    },
  };
}
