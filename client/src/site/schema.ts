/*
 * content/portfolio.json 과 content/i18n/portfolio.en.json 의 형식.
 * 화면은 타입만 가져다 쓰고, 검사는 테스트와 편집 화면(/admin)에서 합니다.
 */
import { z } from "zod";
import { TECH, type TechId } from "./tech";

const text = z.string().trim().min(1);
const texts = z.array(text);
const tech = z.array(z.enum(Object.keys(TECH) as [TechId, ...TechId[]]));

export const FIGURES = ["vlm", "farm", "rag", "revision", "ondevice", "gpu"] as const;
export const HIGHLIGHT_ICONS = ["paper", "patent", "grant", "server", "work", "award"] as const;
export const SKILL_ICONS = ["search", "agent", "model", "server", "web"] as const;

const stackChart = z.object({
  type: z.literal("stack"),
  title: text,
  parts: texts,
  rows: z.array(z.object({ label: text, values: z.array(z.number()), strong: z.boolean().optional() })),
});

const barChart = z.object({
  type: z.literal("bar"),
  title: text,
  max: z.number().positive(),
  rows: z.array(z.object({ label: text, value: z.number(), display: text, strong: z.boolean().optional() })),
});

const titled = z.object({ title: text, text });

const project = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: text,
  summary: text,
  kind: text,
  period: text,
  role: text,
  problem: texts.min(1),
  solution: texts.min(1),
  system: z.array(z.object({ name: text, text })).min(1),
  result: z.array(z.object({ value: text, note: text })).min(1),
  stack: tech,
  links: z.array(z.object({ kind: z.enum(["paper", "code", "demo"]), href: z.string().url() })),
  figure: z.enum(FIGURES),
  detail: z.object({
    problem: text,
    steps: z.array(titled).min(1),
    decisions: z.array(titled),
    charts: z.array(z.discriminatedUnion("type", [stackChart, barChart])),
    table: z.object({ title: text, columns: texts, rows: z.array(texts), strongRow: z.number().optional() }).optional(),
    conditions: texts,
  }),
});

export const portfolioSchema = z.object({
  site: z.object({ title: text, description: text, url: z.string().url() }),
  profile: z.object({
    name: text,
    role: text,
    status: text,
    avatar: z.string().url(),
    field: text,
    intro: texts,
    contacts: z.array(z.object({ type: z.enum(["email", "github", "blog"]), label: text, href: text })),
  }),
  highlights: z.array(z.object({ icon: z.enum(HIGHLIGHT_ICONS), value: text, label: text, note: text, to: text })),
  skills: z.array(z.object({ icon: z.enum(SKILL_ICONS), label: text, work: texts.min(1), items: tech })),
  projects: z.array(project),
  papers: z.array(
    z.object({ title: text, venue: text, grade: text, date: text, role: text, doi: text.optional(), project: text })
  ),
  patents: z.array(z.object({ title: text, status: text, note: text, project: text })),
  grants: z.array(
    z.object({ kind: text, work: text, items: z.array(z.object({ title: text, org: text, period: text })).min(1) })
  ),
  careers: z.array(z.object({ period: text, org: text, role: text, items: texts })),
  education: z.array(z.object({ period: text, org: text, degree: text, note: text })),
  languages: z.array(z.object({ date: text, name: text, level: text })),
  others: z.array(
    z.object({ name: text, summary: text, period: text, kind: text, stack: tech, href: z.string().url().optional() })
  ),
  awards: z.array(
    z.object({
      date: text,
      prize: text,
      event: text,
      name: text,
      summary: text,
      role: text,
      stack: tech,
      href: z.string().url().optional(),
    })
  ),
});

export type Portfolio = z.infer<typeof portfolioSchema>;
export type Project = Portfolio["projects"][number];
export type Chart = Project["detail"]["charts"][number];
export type FigureId = Project["figure"];
