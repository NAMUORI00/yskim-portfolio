/*
 * content/print.json의 형식과 참조 검사.
 * 인쇄본(/print)과 포트폴리오 보기(/portfolio)가 같은 파일을 읽으므로,
 * 편집 화면(/admin)이 저장하기 전에 이 검사를 통과해야 합니다.
 */
import { z } from "zod";
import type { PortfolioContent } from "@/content/types";

const text = z.string().min(1);
const titled = z.strictObject({ title: text, text });

const flowNodeSchema = z.strictObject({
  title: text,
  sub: z.string().optional(),
  highlight: z.boolean().optional(),
  note: z.string().optional(),
});

export const flowFigureSchema = z.strictObject({
  caption: text,
  rows: z.array(z.strictObject({ label: z.string(), nodes: z.array(flowNodeSchema).min(1) })).min(1),
  boundary: z.string().optional(),
  fallback: z.strictObject({ row: z.number().int().min(0), node: z.number().int().min(0), title: text, text }).optional(),
  outcomes: z.array(z.strictObject({ title: text, text, note: z.string().optional() })).optional(),
  outcomeLabel: z.string().optional(),
  example: z
    .strictObject({
      changed: text,
      sentences: z.array(z.strictObject({ sensor: text, before: text, after: z.string().optional() })).min(1),
    })
    .optional(),
});

const printProjectSchema = z.strictObject({
  slug: text,
  title: text,
  tocTitle: z.string().optional(),
  period: z.string().optional(),
  role: z.string().optional(),
  resultsTitle: z.string().optional(),
  status: text,
  summary: text,
  problem: text,
  approach: text,
  figure: flowFigureSchema,
  results: z.array(z.strictObject({ metric: text, baseline: z.string(), before: z.string().optional(), after: text })),
  scope: z.string().optional(),
  paper: z.string().optional(),
  repo: z.string().optional(),
  evaluation: z.array(titled).optional(),
  checks: z.array(z.strictObject({ title: text, env: text, text })).optional(),
});

export const printSchema = z.strictObject({
  title: text,
  edition: text,
  cover: z.strictObject({
    role: text,
    affiliation: text,
    introduction: text,
    facts: z.array(z.strictObject({ value: text, unit: z.string(), label: text, note: z.string() })),
  }),
  about: z.strictObject({
    omitSentences: z.array(text),
    principles: z.array(titled),
    timeline: z.array(z.strictObject({ when: text, what: text, detail: z.string() })),
  }),
  research: z.strictObject({
    title: text,
    lead: text,
    outputs: z.array(titled),
    caption: text,
    areas: z.array(z.strictObject({ title: text, text, slug: text })),
    question: titled,
    lanes: z.array(
      z.strictObject({
        input: titled,
        module: z.strictObject({ title: text, text, status: z.string(), project: text }),
      })
    ),
    areasTitle: text,
  }),
  projects: z.array(printProjectSchema),
  engineering: z.strictObject({
    title: text,
    items: z.array(
      z.strictObject({
        slug: text,
        title: text,
        meta: z.string(),
        text,
        steps: z.array(text),
        figure: flowFigureSchema.optional(),
      })
    ),
  }),
  undergraduate: z.strictObject({
    title: text,
    lead: text,
    awards: z.array(z.strictObject({ date: text, prize: text, event: text, title: text, role: z.string(), tech: z.string() })),
    others: z.array(z.strictObject({ title: text, text, tech: z.string(), slug: text, when: z.string() })),
  }),
  records: z.strictObject({
    skills: z.array(z.strictObject({ label: text, items: z.array(text) })),
    thesis: z.strictObject({ title: text, status: text, venue: text, kind: text, period: text }),
    language: z.string(),
    repos: z.array(z.strictObject({ name: text, text })),
    papers: z.array(z.strictObject({ id: text, kind: text, project: z.string() })),
  }),
});

export type PrintJson = z.infer<typeof printSchema>;

/** 인쇄본에 쓰지 않기로 한 표현. 인쇄본 테스트가 같은 규칙을 검사합니다. */
const FORBIDDEN: [RegExp, string][] = [
  [/·/, "가운뎃점(·)"],
  [/단독|혼자/, "단독, 혼자"],
];

function eachString(value: unknown, path: string, visit: (text: string, path: string) => void): void {
  if (typeof value === "string") visit(value, path);
  else if (Array.isArray(value)) value.forEach((item, index) => eachString(item, `${path}[${index}]`, visit));
  else if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) eachString(item, path ? `${path}.${key}` : key, visit);
}

/** print.json의 형식 오류와 사이트 콘텐츠를 가리키는 참조의 오류를 사람이 읽을 문장으로 돌려줍니다. */
export function checkPrint(value: unknown, content: PortfolioContent): string[] {
  const parsed = printSchema.safeParse(value);
  if (!parsed.success)
    return parsed.error.issues.map(issue => `print.json ${issue.path.join(".") || "(전체)"}: ${issue.message}`);
  const print = parsed.data;
  const errors: string[] = [];
  const projects = new Set(content.projects.map(project => project.slug));
  const need = (slug: string, where: string) => {
    if (!projects.has(slug)) errors.push(`print.json ${where}: 사이트에 없는 프로젝트 ${slug}`);
  };

  const seen = new Set<string>();
  print.projects.forEach((project, index) => {
    const where = `projects[${index}]`;
    need(project.slug, where);
    if (seen.has(project.slug)) errors.push(`print.json ${where}: 같은 프로젝트가 두 번 들어 있습니다 (${project.slug})`);
    seen.add(project.slug);
    checkFigure(project.figure, `${where}.figure`, errors);
  });
  print.research.lanes.forEach((lane, index) => need(lane.module.project, `research.lanes[${index}].module.project`));
  print.research.areas.forEach((area, index) => need(area.slug, `research.areas[${index}].slug`));
  print.engineering.items.forEach((item, index) => {
    need(item.slug, `engineering.items[${index}].slug`);
    if (item.figure) checkFigure(item.figure, `engineering.items[${index}].figure`, errors);
  });
  print.undergraduate.others.forEach((item, index) => need(item.slug, `undergraduate.others[${index}].slug`));

  const papers = new Set(
    content.education.filter(entry => entry.type === "publication" && entry.status === "published").flatMap(entry => (entry.id ? [entry.id] : []))
  );
  print.records.papers.forEach((paper, index) => {
    if (!papers.has(paper.id)) errors.push(`print.json records.papers[${index}].id: 공개된 논문 기록에 없는 id ${paper.id}`);
    if (paper.project) need(paper.project, `records.papers[${index}].project`);
  });

  const summary = content.profile.summary.join(" ");
  print.about.omitSentences.forEach((sentence, index) => {
    if (!summary.includes(sentence)) errors.push(`print.json about.omitSentences[${index}]: 사이트 자기소개에 없는 문장입니다`);
  });

  eachString(print, "", (value, path) => {
    for (const [pattern, name] of FORBIDDEN) if (pattern.test(value)) errors.push(`print.json ${path}: 인쇄본에 쓰지 않는 표현 (${name})`);
  });
  return errors;
}

function checkFigure(figure: PrintJson["projects"][number]["figure"], where: string, errors: string[]): void {
  const fallback = figure.fallback;
  if (!fallback) return;
  const row = figure.rows[fallback.row];
  if (!row) errors.push(`print.json ${where}.fallback.row: 없는 줄 번호 ${fallback.row}`);
  else if (fallback.node >= row.nodes.length) errors.push(`print.json ${where}.fallback.node: 없는 상자 번호 ${fallback.node}`);
}

/** 인쇄본 쪽수: 표지, 자기소개, 연구 개요 + 프로젝트 + 개발, 학부, 기록 */
export function printSheetCount(print: Pick<PrintJson, "projects">): number {
  return 6 + print.projects.length;
}
