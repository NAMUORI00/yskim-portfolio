/*
 * 콘텐츠 검사. 편집 화면은 저장하기 전에, 테스트는 저장소의 파일로 같은 검사를 합니다.
 * 형식이 맞는지, 가리키는 프로젝트가 있는지, 영어 글이 한국어 글과 같은 구조와 수치인지 봅니다.
 */
import { portfolioSchema, type Portfolio } from "@/site/schema";

function parse(label: string, text: string, problems: string[]): Portfolio | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    problems.push(`${label}: JSON 형식 오류, ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
  const result = portfolioSchema.safeParse(value);
  if (result.success) return result.data;
  for (const issue of result.error.issues) problems.push(`${label}: ${issue.path.join(".") || "전체"}, ${issue.message}`);
  return null;
}

/** 성과에서 프로젝트 말고도 옮겨 갈 수 있는 홈의 묶음 */
export const HIGHLIGHT_SECTIONS = ["papers", "grants", "careers", "awards"];

function checkLinks(label: string, content: Portfolio, problems: string[]): void {
  const slugs = content.projects.map(project => project.slug);
  if (new Set(slugs).size !== slugs.length) problems.push(`${label}: 프로젝트 주소 이름이 겹칩니다`);
  for (const item of content.highlights)
    if (!HIGHLIGHT_SECTIONS.includes(item.to) && !slugs.includes(item.to)) problems.push(`${label}: 성과가 없는 곳을 가리킵니다, ${item.to}`);
  for (const item of [...content.papers, ...content.patents])
    if (!slugs.includes(item.project)) problems.push(`${label}: 논문이나 특허가 없는 프로젝트를 가리킵니다, ${item.project}`);
}

/** 글 속의 수를 모읍니다. '제1저자'의 1은 영어에서 First 로 쓰므로 세지 않고, 억과 천만은 영어처럼 백만 단위로 바꿔 셉니다. */
const numbers = (text: string) =>
  (
    text
      .replaceAll("제1저자", "")
      .replace(/(\d+)억/g, (_, value) => `${Number(value) * 100}`)
      .replace(/(\d+)천만/g, (_, value) => `${Number(value) * 10}`)
      .match(/\d+(?:[.,]\d+)*/g) ?? []
  )
    .sort()
    .join(" ");

function compare(ko: unknown, en: unknown, path: string, problems: string[]): void {
  if (typeof ko === "string" && typeof en === "string") {
    if (numbers(ko) !== numbers(en)) problems.push(`영어: ${path} 의 수치가 한국어와 다릅니다`);
    return;
  }
  if (Array.isArray(ko) && Array.isArray(en)) {
    if (ko.length !== en.length) problems.push(`영어: ${path} 의 항목 수가 한국어와 다릅니다`);
    else ko.forEach((item, index) => compare(item, en[index], `${path}.${index}`, problems));
    return;
  }
  if (ko && en && typeof ko === "object" && typeof en === "object") {
    const left = Object.keys(ko);
    if (left.join() !== Object.keys(en).join()) problems.push(`영어: ${path || "전체"} 의 칸이 한국어와 다릅니다`);
    else for (const key of left) compare((ko as Record<string, unknown>)[key], (en as Record<string, unknown>)[key], path ? `${path}.${key}` : key, problems);
    return;
  }
  if (ko !== en) problems.push(`영어: ${path} 의 값이 한국어와 다릅니다`);
}

/** 문제 목록을 돌려줍니다. 비어 있으면 저장해도 됩니다. */
export function checkContent(koText: string, enText: string): string[] {
  const problems: string[] = [];
  const ko = parse("한국어", koText, problems);
  const en = parse("영어", enText, problems);
  if (ko) checkLinks("한국어", ko, problems);
  if (en) checkLinks("영어", en, problems);
  if (ko && en) compare(ko, en, "", problems);
  return problems;
}
