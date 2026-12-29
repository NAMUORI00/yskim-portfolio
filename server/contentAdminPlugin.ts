/*
 * 로컬 개발 서버 전용 저장 API. /admin 화면이 씁니다.
 *   GET  /__admin/api/files  콘텐츠 파일 두 개를 읽습니다
 *   POST /__admin/api/save   { changes: [{ path, text }] } 를 content 폴더에 씁니다
 * 개발 서버(serve)에만 붙고 빌드 결과물에는 들어가지 않습니다. 이 컴퓨터의 브라우저에서 온 요청만 받습니다.
 */
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { changeProblem, CONTENT_PATHS, type ContentFile } from "../client/src/admin/contentFiles";

export const ADMIN_API = "/__admin/api";
export const ADMIN_HEADER = "x-content-admin";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const MAX_BODY_BYTES = 2 * 1024 * 1024;

export function readContent(root: string): { files: ContentFile[] } {
  return { files: CONTENT_PATHS.map(file => ({ path: file, text: fs.readFileSync(path.join(root, file), "utf8") })) };
}

/** 하나라도 문제가 있으면 아무것도 쓰지 않습니다. */
export function writeContent(root: string, changes: unknown): { saved: string[] } {
  if (!Array.isArray(changes) || changes.length === 0) throw new Error("저장할 변경이 없습니다");
  for (const change of changes) {
    const problem = changeProblem(change);
    if (problem) throw new Error(problem);
  }
  const files = changes as ContentFile[];
  for (const file of files) fs.writeFileSync(path.join(root, file.path), file.text, "utf8");
  return { saved: files.map(file => file.path) };
}

const hostName = (value: string) => {
  try {
    return new URL(value).hostname;
  } catch {
    return "";
  }
};

/** 이 컴퓨터에서 연 페이지의 요청인지 봅니다. */
export function isLocalRequest(req: Pick<IncomingMessage, "headers" | "socket">): boolean {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "")) return false;
  if (!LOCAL_HOSTS.has(hostName(`http://${req.headers.host ?? ""}`))) return false;
  return !req.headers.origin || LOCAL_HOSTS.has(hostName(req.headers.origin));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error("요청이 너무 큽니다");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export function createContentAdminHandler(root: string) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const route = (req.url ?? "").split("?")[0];
    if (!isLocalRequest(req)) return send(res, 403, { error: "이 컴퓨터의 브라우저에서만 쓸 수 있습니다" });
    if (req.headers[ADMIN_HEADER] !== "1") return send(res, 403, { error: "편집 화면에서 보낸 요청이 아닙니다" });
    try {
      if (req.method === "GET" && route === "/files") return send(res, 200, readContent(root));
      if (req.method === "POST" && route === "/save") {
        const { changes } = JSON.parse(await readBody(req)) as { changes?: unknown };
        return send(res, 200, writeContent(root, changes));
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
