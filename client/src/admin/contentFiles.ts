/*
 * 편집 화면이 다루는 파일과 저장 형식.
 * 브라우저(편집 화면)와 Node(개발 서버의 저장 API)가 함께 쓰므로 다른 모듈을 불러오지 않습니다.
 */
export const KO_PATH = "content/portfolio.json";
export const EN_PATH = "content/i18n/portfolio.en.json";
export const CONTENT_PATHS = [KO_PATH, EN_PATH] as const;

export interface ContentFile {
  path: string;
  text: string;
}

/** 저장소의 JSON 형식: 두 칸 들여쓰기, 줄바꿈은 LF, 끝에 줄바꿈 하나 */
export const serializeJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** 저장할 수 없는 변경이면 까닭을 돌려줍니다. */
export function changeProblem(change: unknown): string | null {
  if (!change || typeof change !== "object") return "변경의 모양이 올바르지 않습니다";
  const { path, text } = change as Partial<ContentFile>;
  if (typeof path !== "string" || !(CONTENT_PATHS as readonly string[]).includes(path)) return `고칠 수 없는 파일입니다: ${String(path)}`;
  if (typeof text !== "string") return `글이 없습니다: ${path}`;
  try {
    JSON.parse(text);
  } catch {
    return `JSON 형식이 아닙니다: ${path}`;
  }
  return null;
}
