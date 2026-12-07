/*
 * 편집 화면이 다루는 content 파일의 경로 규칙과 저장 형식.
 * 브라우저(편집 화면)와 Node(개발 서버의 편집 API)가 함께 쓰므로 다른 모듈을 불러오지 않습니다.
 */

export interface ContentFile {
  path: string;
  text: string;
}

/** 편집 화면이 고칠 수 있는 파일. 저장소 뿌리 기준, 슬래시로 적습니다. */
const EDITABLE = /^content\/(?:[a-z0-9-]+\.json|i18n\/[a-z0-9.-]+\.json|knowledge\/[a-z0-9-]+\.json|(?:projects|research)\/[a-z0-9-]+\.mdx)$/;

/** 사람이 고치지 않는 파일: 별표 저장소 목록은 자동 갱신, 옮김 기록은 한 번 쓰고 둔 것입니다. */
const GENERATED = new Set(["content/starred.json", "content/knowledge/migration-audit.json"]);

export function isEditablePath(path: string): boolean {
  return EDITABLE.test(path) && !path.includes("..") && !GENERATED.has(path);
}

/** 화면에 읽기 전용으로 보여 주는 content 파일 (검사에는 쓰지만 저장하지 않습니다) */
export function isContentPath(path: string): boolean {
  return EDITABLE.test(path) && !path.includes("..");
}

/**
 * 근거 문장을 찾을 때 읽는 저장소 파일. content 밖의 파일은 읽기만 합니다.
 * 목록은 content/knowledge/catalog.json 의 sources[].files 에서 오며, 이 규칙을 벗어난 경로는 읽지 않습니다.
 */
const REFERENCE = /^(?:README\.md|docs\/[a-z0-9-]+\.md|client\/src\/components\/capabilities\/[A-Za-z0-9]+\.ts)$/;

export function isReferencePath(path: string): boolean {
  return REFERENCE.test(path) && !path.includes("..");
}

const CRLF = /\r\n/g;
const LF = /\n/g;

export function usesCrlf(text: string): boolean {
  return text.includes("\r\n");
}

/** 줄바꿈 종류만 이전 글과 같게 맞춥니다 (원본 편집 칸의 글은 LF 로 다룹니다). */
export function matchEol(text: string, previous?: string): string {
  const lf = text.replace(CRLF, "\n");
  return previous !== undefined && usesCrlf(previous) ? lf.replace(LF, "\r\n") : lf;
}

/** 줄바꿈과 끝 줄바꿈을 이전 글과 같게 맞춥니다. 새 파일은 LF와 끝 줄바꿈 하나를 씁니다. */
export function matchLineEndings(text: string, previous?: string): string {
  const body = text.replace(CRLF, "\n").replace(/\n+$/, "");
  const trailing = previous === undefined ? "\n" : (/(?:\r?\n)+$/.exec(previous)?.[0].replace(CRLF, "\n") ?? "");
  return matchEol(body + trailing, previous);
}

/** 저장소의 JSON 형식: 두 칸 들여쓰기. 줄바꿈은 이전 파일을 따릅니다. */
export function serializeJson(value: unknown, previous?: string): string {
  return matchLineEndings(JSON.stringify(value, null, 2), previous);
}

/** 같은 내용이면 글자 하나 바꾸지 않습니다 (불필요한 diff 방지). */
export function isCanonicalJson(text: string): boolean {
  try {
    return serializeJson(JSON.parse(text), text) === text;
  } catch {
    return false;
  }
}

const KNOWLEDGE_LINE = /^knowledge:[^\r\n]*$/m;

/** mdx 머리말의 knowledge 줄 (한 줄 JSON) 을 읽습니다. 없으면 null. */
export function readKnowledgeLine(mdx: string): unknown {
  const line = KNOWLEDGE_LINE.exec(mdx)?.[0];
  if (!line) return null;
  return JSON.parse(line.slice("knowledge:".length).trim());
}

/** mdx 머리말의 knowledge 줄만 바꿉니다. 다른 줄은 건드리지 않습니다. */
export function replaceKnowledgeLine(mdx: string, knowledge: unknown): string {
  const line = `knowledge: ${JSON.stringify(knowledge)}`;
  if (KNOWLEDGE_LINE.test(mdx)) return mdx.replace(KNOWLEDGE_LINE, () => line);
  const eol = usesCrlf(mdx) ? "\r\n" : "\n";
  if (!mdx.startsWith(`---${eol}`)) throw new Error("머리말(---)이 없는 mdx 입니다");
  return `---${eol}${line}${eol}${mdx.slice(3 + eol.length)}`;
}

/** 저장 요청에 담긴 변경 하나를 받아도 되는지 검사합니다. 문제가 있으면 이유를 돌려줍니다. */
export function changeProblem(change: unknown): string | null {
  if (!change || typeof change !== "object") return "변경 형식이 잘못되었습니다";
  const { path, text } = change as Partial<ContentFile>;
  if (typeof path !== "string" || typeof text !== "string") return "path 와 text 가 필요합니다";
  if (!isEditablePath(path)) return `편집할 수 없는 경로입니다: ${path}`;
  if (text.length > 2_000_000) return `파일이 너무 큽니다: ${path}`;
  if (text.includes("\u0000")) return `글이 아닌 내용입니다: ${path}`;
  if (path.endsWith(".json")) {
    try {
      JSON.parse(text);
    } catch (error) {
      return `JSON 형식 오류: ${path} (${error instanceof Error ? error.message : String(error)})`;
    }
  } else if (!text.replace(CRLF, "\n").startsWith("---\n")) return `머리말(---)이 없는 mdx 입니다: ${path}`;
  return null;
}
