/*
 * 저장 전 초안 검사.
 * 빌드와 테스트가 쓰는 검사(콘텐츠 형식, 지식 근거, print.json 참조)를 초안 글에 그대로 돌려,
 * 저장하면 빌드가 깨질 변경을 편집 화면에서 먼저 알려 줍니다.
 */
import { z } from "zod";
import { buildBaseContent, type PortfolioContent } from "@/content";
import { contentRevision } from "@/content/contentRevision";
import { knowledgeSkills, type KnowledgeCatalog, type KnowledgeSources } from "@/content/knowledge";
import { validateKnowledge } from "@/content/knowledgeValidation";
import { parseFrontmatter } from "@/content/markdown";
import type { KnowledgeRecord, SkillGroup } from "@/content/types";
import { buildPortfolioView, untranslatedStrings, type PrintDictionary } from "@/portfolio/model";
import type { PrintData } from "@/print/printModel";
import { checkPrint, printSchema, printSheetCount, type PrintJson } from "@/print/printSchema";

/** 경로 → 글 */
export type Files = Record<string, string>;

export const PATHS = {
  site: "content/site.json",
  profile: "content/profile.json",
  education: "content/education.json",
  skills: "content/skills.json",
  starred: "content/starred.json",
  order: "content/order.json",
  print: "content/print.json",
  catalog: "content/knowledge/catalog.json",
  supplemental: "content/knowledge/supplemental.json",
  english: "content/i18n/en.json",
  revisions: "content/i18n/source-revisions.json",
  printEnglish: "content/i18n/print.en.json",
} as const;

const localized = z.object({ ko: z.string().min(1), en: z.string().min(1) });
const record = z.object({
  claims: z.array(z.object({ node: z.string().min(1), mode: z.string(), quote: z.string().min(1) })),
  relations: z.array(z.object({ from: z.string(), to: z.string(), relation: z.string(), quote: z.string().min(1) })),
});
const catalogSchema = z.object({
  domains: z.array(z.object({ id: z.string().min(1), label: localized, title: localized, summary: localized })),
  nodes: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "id 는 영문 소문자, 숫자, 하이픈으로 적습니다"),
      kind: z.enum(["tech", "concept", "method"]),
      domain: z.string().min(1),
      label: localized,
      stack: z.string().min(1).optional(),
      what: localized,
    })
  ),
  sources: z.array(z.object({ id: z.string().min(1), kind: z.string(), files: z.array(z.string()) })),
});
const supplementalSchema = z.record(z.string(), record);
const orderSchema = z.object({ research: z.array(z.string()), projects: z.array(z.string()) });
const dictionarySchema = z.record(z.string(), z.string());

export interface DraftCheck {
  /** 저장을 막는 문제 */
  errors: string[];
  /** 저장을 막지 않는 알림 */
  notes: string[];
  /** 초안으로 만든 사이트 콘텐츠 (기술 스택은 지식에서 계산한 값) */
  content: PortfolioContent | null;
  sources: KnowledgeSources | null;
  print: PrintJson | null;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function issues(error: unknown, where: string): string[] {
  if (error instanceof z.ZodError) return error.issues.map(issue => `${where} ${issue.path.join(".") || "(전체)"}: ${issue.message}`);
  return [`${where}: ${message(error)}`];
}

/** 지식 검사의 영어 메시지를 편집 화면에서 읽기 쉬운 말로 바꿉니다. */
export function knowledgeMessage(text: string): string {
  const rules: [RegExp, (m: RegExpExecArray) => string][] = [
    [/^Duplicate knowledge id$/, () => "지식 목록에 같은 id 가 두 번 있습니다"],
    [/^Unknown domain: (.+)$/, m => `지식 ${m[1]}: 없는 분야입니다`],
    [/^Duplicate canonical name: (.+)$/, m => `같은 이름의 지식이 두 개 있습니다: ${m[1]}`],
    [/^Duplicate timeline id$/, () => "이력에 같은 id 가 두 번 있습니다"],
    [/^Missing source: (.+)$/, m => `근거 출처가 없습니다: ${m[1]}`],
    [/^Unknown evidence: (.+)$/, m => `지식 목록에 없는 근거 출처입니다: ${m[1]}`],
    [/^Missing file: (.+)$/, m => `근거 파일을 읽을 수 없습니다: ${m[1]}`],
    [/^(.+): unknown node (.+)$/, m => `${m[1]}: 지식 목록에 없는 항목 ${m[2]}`],
    [/^(.+): invalid claim mode$/, m => `${m[1]}: 근거 종류가 잘못되었습니다`],
    [/^(.+)\/(.+?): stale quote ([\s\S]+)$/, m => `${m[1]}, ${m[2]}: 근거 문장이 원문에 없습니다 (${m[3]})`],
    [/^(.+): stale relation quote (.+)$/, m => `${m[1]}: 관계의 근거 문장이 원문에 없습니다 (${m[2]})`],
    [/^(.+): invalid edge (.+)$/, m => `${m[1]}: 관계가 가리키는 항목이 없습니다 (${m[2]})`],
    [/^(.+): edge has no source claim$/, m => `${m[1]}: 근거가 없는 항목끼리 이은 관계가 있습니다`],
    [/^Published entry lacks knowledge: (.+)$/, m => `${m[1]}: 공개 항목에 지식 근거가 하나도 없습니다`],
  ];
  for (const [pattern, format] of rules) {
    const match = pattern.exec(text);
    if (match) return format(match);
  }
  return text;
}

export function mdxPaths(files: Files, kind: "projects" | "research"): string[] {
  return Object.keys(files)
    .filter(path => path.startsWith(`content/${kind}/`) && path.endsWith(".mdx"))
    .sort();
}

/** print.json 으로 만들 PDF 포트폴리오의 쪽수. 읽을 수 없으면 null. */
function printSheets(files: Files): number | null {
  try {
    const parsed = printSchema.safeParse(JSON.parse(files[PATHS.print]));
    return parsed.success ? printSheetCount(parsed.data) : null;
  } catch {
    return null;
  }
}

/**
 * 초안 글 전체를 검사합니다. reference 는 근거 문장을 찾을 때 읽는 저장소 파일입니다.
 * saved(저장되어 있는 글)를 주면 초안이 PDF 포트폴리오의 쪽수를 바꾸는지도 알려 줍니다.
 */
export function checkDraft(files: Files, reference: Files = {}, saved?: Files): DraftCheck {
  const errors: string[] = [];
  const notes: string[] = [];
  const failed: DraftCheck = { errors, notes, content: null, sources: null, print: null };

  const json = (path: string): unknown => {
    const text = files[path];
    if (text === undefined) {
      errors.push(`${path}: 파일이 없습니다`);
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch (error) {
      errors.push(`${path}: JSON 형식 오류 (${message(error)})`);
      return undefined;
    }
  };
  const shaped = <T>(path: string, schema: z.ZodType<T>): T | undefined => {
    const value = json(path);
    if (value === undefined) return undefined;
    const parsed = schema.safeParse(value);
    if (parsed.success) return value as T;
    errors.push(...issues(parsed.error, path));
    return undefined;
  };

  const site = json(PATHS.site);
  const profile = json(PATHS.profile);
  const education = json(PATHS.education);
  const skills = json(PATHS.skills);
  const starred = json(PATHS.starred);
  const printValue = json(PATHS.print);
  const order = shaped(PATHS.order, orderSchema);
  const catalog = shaped(PATHS.catalog, catalogSchema);
  const supplemental = shaped(PATHS.supplemental, supplementalSchema);
  json(PATHS.english);
  json(PATHS.revisions);
  shaped(PATHS.printEnglish, dictionarySchema);

  for (const kind of ["projects", "research"] as const)
    for (const path of mdxPaths(files, kind)) {
      try {
        const { data } = parseFrontmatter(files[path]);
        const name = path.slice(path.lastIndexOf("/") + 1, -".mdx".length);
        if (data.slug !== name) errors.push(`${path}: slug 가 파일 이름과 다릅니다 (${String(data.slug ?? "")})`);
        if (data.knowledge !== undefined) {
          const parsed = record.safeParse(data.knowledge);
          if (!parsed.success) errors.push(...issues(parsed.error, `${path} knowledge`));
        }
      } catch (error) {
        errors.push(`${path}: ${message(error)}`);
      }
    }
  if (errors.length || !order || !catalog || !supplemental) return failed;

  let content: PortfolioContent;
  try {
    content = buildBaseContent({
      site,
      profile,
      education,
      skills,
      starred,
      order,
      research: mdxPaths(files, "research").map(path => files[path]),
      projects: mdxPaths(files, "projects").map(path => files[path]),
    });
  } catch (error) {
    errors.push(...issues(error, "콘텐츠"));
    return failed;
  }

  const sources: KnowledgeSources = {
    catalog: catalog as unknown as KnowledgeCatalog,
    supplemental: supplemental as unknown as Record<string, KnowledgeRecord>,
    layout: content.skills as SkillGroup[],
  };
  const read = (path: string): string => {
    const text = files[path] ?? reference[path];
    if (text === undefined) throw new Error(`missing ${path}`);
    return text;
  };
  try {
    errors.push(...validateKnowledge(content, read, sources).map(knowledgeMessage));
  } catch (error) {
    errors.push(`지식 검사: ${message(error)}`);
    return failed;
  }

  const shown: PortfolioContent = { ...content, skills: knowledgeSkills(content, sources) };
  errors.push(...checkPrint(printValue, shown));
  const parsedPrint = printSchema.safeParse(printValue);
  const print = parsedPrint.success ? parsedPrint.data : null;
  if (print && saved) {
    const sheets = printSheetCount(print);
    const before = printSheets(saved);
    if (before !== null && before !== sheets)
      notes.push(
        `PDF 포트폴리오가 ${before}쪽에서 ${sheets}쪽으로 바뀝니다 (대표 프로젝트 ${print.projects.length}건). 인쇄본 테스트가 확인하는 쪽수(client/src/print/PrintPortfolio.test.tsx)도 함께 고쳐야 합니다.`
      );
  }
  return { errors, notes, content: shown, sources, print };
}

export interface TranslationReport {
  /** 한국어 원문이 바뀌어 영어가 숨겨진 사이트 항목 */
  stale: { key: string; title: string }[];
  /** 포트폴리오 보기의 문장 가운데 영어 사전(print.en.json)에 없는 것 */
  missing: string[];
  /** 사전에 있지만 지금 보기에 나오지 않는 문장 */
  unused: string[];
}

/** 영어가 원문과 어긋난 곳을 찾습니다. 저장을 막지 않는 점검입니다. */
export function translationReport(check: DraftCheck, files: Files): TranslationReport {
  const report: TranslationReport = { stale: [], missing: [], unused: [] };
  if (!check.content || !check.print) return report;
  let revisions: Record<string, string> = {};
  let dictionary: PrintDictionary = {};
  let english: { education?: unknown[]; research?: Record<string, unknown>; projects?: Record<string, unknown> } = {};
  try {
    revisions = JSON.parse(files[PATHS.revisions]) as Record<string, string>;
    dictionary = JSON.parse(files[PATHS.printEnglish]) as PrintDictionary;
    english = JSON.parse(files[PATHS.english]) as typeof english;
  } catch {
    return report;
  }
  const { content } = check;
  content.education.forEach((entry, index) => {
    const key = entry.id ?? `education:${index}`;
    if (english.education?.[index] && revisions[key] !== contentRevision(entry)) report.stale.push({ key, title: entry.degree });
  });
  for (const entry of content.research)
    if (english.research?.[entry.slug] && revisions[`research:${entry.slug}`] !== contentRevision(entry))
      report.stale.push({ key: `research:${entry.slug}`, title: entry.title });
  for (const entry of content.projects)
    if (english.projects?.[entry.slug] && revisions[`project:${entry.slug}`] !== contentRevision(entry))
      report.stale.push({ key: `project:${entry.slug}`, title: entry.name });

  try {
    const view = buildPortfolioView({ content, print: check.print as unknown as PrintData, blind: false });
    report.missing = untranslatedStrings(view, dictionary);
    const used = new Set<string>();
    const visit = (value: unknown): void => {
      if (typeof value === "string") used.add(value);
      else if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") Object.values(value).forEach(visit);
    };
    visit(view);
    report.unused = Object.keys(dictionary).filter(key => !used.has(key));
  } catch {
    /* 보기 자료를 만들 수 없으면 사전 점검은 건너뜁니다 */
  }
  return report;
}

/** 원본과 달라진 파일의 경로 */
export function changedPaths(original: Files, draft: Files): string[] {
  return Object.keys(draft)
    .filter(path => draft[path] !== original[path])
    .sort();
}
