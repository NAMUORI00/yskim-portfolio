/*
 * 콘텐츠를 읽고 쓰는 곳.
 * 지금은 로컬 개발 서버의 편집 API 하나만 있습니다. 배포판에서도 편집하려면 같은 모양의 저장소
 * (예: 변경을 GitHub 풀 리퀘스트로 올리는 저장소)를 더해 편집 화면에 넘기면 됩니다.
 */
import type { ContentFile } from "./contentFiles";

export interface StoredFile extends ContentFile {
  /** 편집 화면에서 고칠 수 있는 파일인지 (자동 갱신 파일은 읽기만 합니다) */
  editable: boolean;
}

export interface ContentSnapshot {
  files: StoredFile[];
  /** 근거 문장을 찾을 때 읽는 저장소 파일 (읽기 전용) */
  reference: ContentFile[];
}

export interface ContentStore {
  /** 화면에 보여 줄 저장 위치 이름 */
  label: string;
  load(): Promise<ContentSnapshot>;
  save(changes: ContentFile[]): Promise<{ saved: string[] }>;
}

const API = "/__admin/api";
const HEADERS = { "X-Content-Admin": "1" };

async function result<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? `편집 API 응답 오류 (${response.status})`);
  return body;
}

/** pnpm dev 로 띄운 개발 서버가 content 폴더를 읽고 씁니다. */
export const localDevStore: ContentStore = {
  label: "이 컴퓨터의 content 폴더",
  async load() {
    return result<ContentSnapshot>(await fetch(`${API}/files`, { headers: HEADERS, cache: "no-store" }));
  },
  async save(changes) {
    return result<{ saved: string[] }>(
      await fetch(`${API}/save`, {
        method: "POST",
        headers: { ...HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      })
    );
  },
};
