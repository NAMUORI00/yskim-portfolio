import printData from "@content/print.json";
import { portfolioContent } from "@/content";
import type { EducationEntry, PortfolioContent, ProjectEntry } from "@/content/types";
import { blindContent, blindDeep, blindText } from "./blind";

export interface FlowNode {
  title: string;
  sub?: string;
  highlight?: boolean;
  /** 포트폴리오 보기(/portfolio)에서 상자를 누르면 나오는 단계 설명. 인쇄본에는 싣지 않습니다. */
  note?: string;
}

export interface FlowRow {
  label: string;
  nodes: FlowNode[];
}

export interface ResultRow {
  metric: string;
  baseline: string;
  before?: string;
  after: string;
}

export interface FlowFigure {
  caption: string;
  rows: FlowRow[];
  boundary?: string;
  /** 흐름 중간 상자에서 아래로 빠지는 우회 경로 */
  fallback?: { row: number; node: number; title: string; text: string };
  /** 흐름 끝에서 갈라지는 결과 (note는 포트폴리오 보기의 단계 설명) */
  outcomes?: { title: string; text: string; note?: string }[];
  outcomeLabel?: string;
  /** 문장 단위 수정 예시 */
  example?: { changed: string; sentences: { sensor: string; before: string; after?: string }[] };
}

export interface PrintProject {
  slug: string;
  title: string;
  /** 차례에 쓰는 짧은 제목 */
  tocTitle?: string;
  /** 인쇄본 왼쪽 메타의 기간과 맡은 역할 (없으면 사이트 원문) */
  period?: string;
  role?: string;
  /** 결과 표의 행이 모두 같은 비교 기준이면 그 기준을 표 제목으로 씁니다. */
  resultsTitle?: string;
  status: string;
  summary: string;
  problem: string;
  approach: string;
  figure: FlowFigure;
  results: ResultRow[];
  scope?: string;
  paper?: string;
  repo?: string;
  evaluation?: { title: string; text: string }[];
  checks?: { title: string; env: string; text: string }[];
}

/** 연구 밖에서 만든 서비스와 도구 한 건 */
export interface EngineeringItem {
  slug: string;
  title: string;
  meta: string;
  text: string;
  steps: string[];
  /** 포트폴리오 보기에서만 그리는 구조도. 인쇄본은 쓰지 않습니다. */
  figure?: FlowFigure;
}

export type PrintData = Omit<typeof printData, "projects" | "engineering"> & {
  projects: PrintProject[];
  engineering: { title: string; items: EngineeringItem[] };
};

export const print = printData as unknown as PrintData;

/** 인쇄본이 읽는 자료. 블라인드 판은 개인 정보를 뺀 사본을 씁니다. */
export interface PrintSource {
  content: PortfolioContent;
  print: PrintData;
  blind: boolean;
}

export const normalSource: PrintSource = { content: portfolioContent, print, blind: false };

let blindCache: PrintSource | null = null;
export function blindSource(): PrintSource {
  blindCache ??= { content: blindContent(portfolioContent), print: blindDeep(print), blind: true };
  return blindCache;
}

export function printSource(blind: boolean): PrintSource {
  return blind ? blindSource() : normalSource;
}

/** 제출 편집기에서 넘어온 소개 문구도 블라인드 판에서는 같은 규칙으로 가립니다. */
export function sourceText(text: string, src: PrintSource = normalSource): string {
  return src.blind ? blindText(text) : text;
}

/** 사이트 문구의 가운뎃점 구분을 인쇄본에서는 쉼표로 바꿉니다. */
export function plain(text: string): string {
  return text.replace(/\s*·\s*/g, ", ");
}

/** mdx 본문에서 "## 제목" 바로 아래 문단을 꺼냅니다. */
export function sectionText(body: string, heading: string): string {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex(line => line.trim() === `## ${heading}`);
  if (start < 0) return "";
  const out: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (line.trim()) out.push(line.trim());
  }
  return out.join(" ");
}

export function projectBySlug(slug: string, src: PrintSource = normalSource): ProjectEntry | undefined {
  return src.content.projects.find(project => project.slug === slug);
}

/** 사이트에서 비공개로 둔 프로젝트는 인쇄본에도 저장소를 적지 않습니다. */
export function repoUrl(project: PrintProject, src: PrintSource = normalSource): string {
  if (src.blind) return "";
  const source = projectBySlug(project.slug, src);
  if (source?.private) return "";
  return project.repo ?? source?.link ?? "";
}

/** 사이트 자기소개를 그대로 쓰되, print.json에서 인쇄본에서만 뺄 문장으로 정한 것은 덜어 냅니다.
 *  문단 가운데 문장을 덜어 내도 빈칸이 두 칸 남지 않게 합니다(영어 사전의 열쇠와 맞추기 위해). */
export function aboutParagraphs(src: PrintSource = normalSource): string[] {
  return src.content.profile.summary
    .map(paragraph =>
      src.print.about.omitSentences
        .reduce((text, sentence) => text.replace(sentence, ""), paragraph)
        .replace(/\s{2,}/g, " ")
        .trim()
    )
    .filter(Boolean);
}

export function shortUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const byType = (types: EducationEntry["type"][], src: PrintSource) =>
  src.content.education.filter(
    entry => types.includes(entry.type) && entry.status === "published"
  );

export const publications = (src: PrintSource = normalSource) => byType(["publication"], src);
export interface CareerRow {
  period: string;
  org: string;
  role: string;
}

/** 경력 줄. 같은 역할의 단기 활동(코딩교육 보조강사)은 한 줄로 묶습니다. */
export function careers(src: PrintSource = normalSource): CareerRow[] {
  const rows: CareerRow[] = [];
  for (const entry of byType(["research", "work"], src)) {
    const role = entry.degree.replace(/\s*\(단기\)$/, "");
    const same = rows.find(row => row.role === role && /보조강사/.test(role));
    if (same) {
      same.period = `${same.period}, ${entry.period}`;
      same.org = `${same.org}, ${plain(entry.school)}`;
      continue;
    }
    rows.push({
      period: entry.period.replace(" — ", " ~ "),
      org: plain(entry.school),
      role,
    });
  }
  return rows;
}
export const degrees = (src: PrintSource = normalSource) => byType(["education"], src);

/** 인쇄본의 프로젝트 쪽. print.json에 정리한 프로젝트는 그 문구로, 나머지는 사이트 원문으로 그립니다. */
export type PrintItem =
  | { kind: "curated"; slug: string; title: string; project: PrintProject }
  | { kind: "generic"; slug: string; title: string; project: ProjectEntry };

export function printItems(order?: string[], src: PrintSource = normalSource): PrintItem[] {
  const slugs =
    order && order.length > 0
      ? Array.from(new Set(order))
      : src.print.projects.map(p => p.slug);
  return slugs.flatMap((slug): PrintItem[] => {
    const curated = src.print.projects.find(p => p.slug === slug);
    if (curated)
      return [
        { kind: "curated", slug, title: curated.tocTitle ?? curated.title, project: curated },
      ];
    const source = projectBySlug(slug, src);
    return source && source.status === "published"
      ? [{ kind: "generic", slug, title: source.name, project: source }]
      : [];
  });
}

/** 인쇄본 기본 구성(print.json의 프로젝트 순서). */
export function printDefaultProjects(): string[] {
  return print.projects.map(project => project.slug);
}

/** 사이트에서 저장소를 공개하지 않았지만 인쇄본에 정리해 둔 프로젝트. 제출용 공식 양식에는 넣지 않습니다. */
export function designOnlyProjects(): ProjectEntry[] {
  return print.projects.flatMap(item => {
    const source = projectBySlug(item.slug);
    return source && source.private && source.status === "published"
      ? [source]
      : [];
  });
}

/** 제출용 편집기(/insights)에서 고른 구성을 인쇄본으로 넘깁니다. 서버로 보내지 않고 이 탭에만 둡니다. */
export const PRINT_HANDOFF_KEY = "namuori:print-handoff";

export interface PrintHandoff {
  projects: string[];
  introduction: string;
  /** 블라인드 채용용 판 (개인 정보를 뺀 판) */
  blind?: boolean;
}

export function writeHandoff(handoff: PrintHandoff): void {
  try {
    sessionStorage.setItem(PRINT_HANDOFF_KEY, JSON.stringify(handoff));
  } catch {
    // 저장소를 쓸 수 없으면 기본 구성으로 엽니다.
  }
}

export function readHandoff(): PrintHandoff | null {
  try {
    const raw = sessionStorage.getItem(PRINT_HANDOFF_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<PrintHandoff>;
    return {
      projects: Array.isArray(data.projects) ? data.projects.map(String) : [],
      introduction:
        typeof data.introduction === "string" ? data.introduction : "",
      blind: data.blind === true,
    };
  } catch {
    return null;
  }
}

export interface Sheet {
  id: string;
  title: string;
}

/** 쪽 순서. 목차와 쪽 번호가 이 목록을 따릅니다. */
export function sheets(items: PrintItem[] = printItems(), src: PrintSource = normalSource): Sheet[] {
  return [
    { id: "cover", title: "표지" },
    { id: "about", title: "자기소개와 이력" },
    { id: "research", title: src.print.research.title },
    ...items.map((item, index) => ({
      id: `project-${index + 1}`,
      title: item.title,
    })),
    { id: "engineering", title: src.print.engineering.title },
    { id: "undergraduate", title: src.print.undergraduate.title },
    { id: "records", title: "논문, 경력, 학력, 기술" },
  ];
}

/** 주소의 blind 값(1이면 블라인드, 0이면 일반)이 있으면 그것을, 없으면 편집기에서 넘어온 선택을 따릅니다. */
export function isBlindRequest(search: string, handoff: PrintHandoff | null): boolean {
  const value = new URLSearchParams(search).get("blind");
  if (value !== null) return value === "1" || value === "true";
  return handoff?.blind === true;
}
