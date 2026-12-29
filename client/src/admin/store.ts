/* pnpm dev 로 띄운 개발 서버의 저장 API 를 부릅니다. */
import type { ContentFile } from "./contentFiles";

const API = "/__admin/api";
const HEADERS = { "X-Content-Admin": "1" };

async function result<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new Error(body?.error ?? `응답 오류 (${response.status})`);
  return body;
}

export const loadContent = async () => result<{ files: ContentFile[] }>(await fetch(`${API}/files`, { headers: HEADERS, cache: "no-store" }));

export const saveContent = async (changes: ContentFile[]) =>
  result<{ saved: string[] }>(
    await fetch(`${API}/save`, {
      method: "POST",
      headers: { ...HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ changes }),
    })
  );
