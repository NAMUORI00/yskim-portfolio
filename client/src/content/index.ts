import { knowledgeSkills } from "./knowledge";
import site from "@content/site.json";
import profile from "@content/profile.json";
import education from "@content/education.json";
import skills from "@content/skills.json";
import starred from "@content/starred.json";
import order from "@content/order.json";
import englishTranslationsData from "@content/i18n/en.json";
import { parseFrontmatter } from "./markdown";
import { validatePortfolioContent } from "./schema";
import type { EnglishTranslations } from "@/lib/i18nContent";
import type { ProjectCategory, ProjectEntry, ProjectEvaluation, ProjectFocus, ProjectMetric, ProjectProofLevel, ResearchEntry } from "./types";

const researchModules = import.meta.glob<string>("@content/research/*.mdx", { eager: true, import: "default", query: "?raw" });
const projectModules = import.meta.glob<string>("@content/projects/*.mdx", { eager: true, import: "default", query: "?raw" });

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function bool(value: unknown): boolean {
  return value === true || value === "true";
}

function status(value: unknown): "draft" | "published" | "archived" {
  return value === "draft" || value === "archived" ? value : "published";
}

function optionalString(value: unknown): string | undefined {
  const text = typeof value === "string" ? value.trim() : "";
  return text || undefined;
}

function projectCategory(value: unknown): ProjectCategory | undefined {
  return value === "career" || value === "toy" || value === "undergraduate" ? value : undefined;
}

function projectFocus(value: unknown): ProjectFocus | undefined {
  return value === "research" || value === "product" || value === "tool" || value === "experiment" ? value : undefined;
}

function projectProofLevel(value: unknown): ProjectProofLevel | undefined {
  return value === "core" || value === "supporting" || value === "exploration" ? value : undefined;
}

function projectMetrics(value: unknown): ProjectMetric[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const metric = item as Record<string, unknown>;
      const label = String(metric.label ?? "").trim();
      const valueText = String(metric.value ?? "").trim();
      if (!label || !valueText) return null;
      return {
        label,
        value: valueText,
        ...(optionalString(metric.baseline) ? { baseline: optionalString(metric.baseline) } : {}),
        ...(optionalString(metric.note) ? { note: optionalString(metric.note) } : {}),
      };
    })
    .filter((item): item is ProjectMetric => Boolean(item));
}

function projectEvaluation(value: unknown): ProjectEvaluation | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const evaluation = value as Record<string, unknown>;
  return {
    ...(optionalString(evaluation.baseline) ? { baseline: optionalString(evaluation.baseline) } : {}),
    ...(optionalString(evaluation.dataset) ? { dataset: optionalString(evaluation.dataset) } : {}),
    ...(optionalString(evaluation.method) ? { method: optionalString(evaluation.method) } : {}),
  };
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((term) => text.includes(term));
}

function inferProjectFocusFromText(values: string[]): ProjectFocus {
  const text = values.join(" ").toLowerCase();
  if (includesAny(text, ["rag", "llm", "ai", "qdrant", "ollama", "pytorch", "cuda", "huggingface", "research", "retrieval", "실험", "연구"])) {
    return "research";
  }
  if (includesAny(text, ["github api", "cloudflare", "automation", "cli", "shell", "ubuntu", "worker", "installer", "배포", "자동화"])) {
    return "tool";
  }
  if (includesAny(text, ["spring", "jpa", "react", "next", "board", "blog", "ui", "product", "서비스"])) {
    return "product";
  }
  return "experiment";
}

function parseResearch(source: string): ResearchEntry {
  const { data, body } = parseFrontmatter(source);
  return {
    slug: String(data.slug ?? ""),
    knowledge: data.knowledge as ResearchEntry["knowledge"],
    title: String(data.title ?? ""),
    status: status(data.status),
    desc: String(data.desc ?? ""),
    coverImage: optionalString(data.coverImage),
    showDiagram: bool(data.showDiagram),
    body,
  };
}

function parseProject(source: string): ProjectEntry {
  const { data, body } = parseFrontmatter(source);
  const highlight = bool(data.highlight);
  const tags = stringArray(data.tags);
  const desc = String(data.desc ?? "");
  const metric = String(data.metric ?? "");
  const name = String(data.name ?? "");
  const slug = String(data.slug ?? "");
  return {
    slug,
    knowledge: data.knowledge as ProjectEntry["knowledge"],
    name,
    period: String(data.period ?? ""),
    status: status(data.status),
    desc,
    metric,
    category: projectCategory(data.category) ?? (highlight ? "career" : "toy"),
    focus: projectFocus(data.focus) ?? inferProjectFocusFromText([slug, name, desc, metric, tags.join(" "), body]),
    proofLevel: projectProofLevel(data.proofLevel) ?? (highlight ? "core" : "exploration"),
    metrics: projectMetrics(data.metrics) ?? [],
    evaluation: projectEvaluation(data.evaluation) ?? {},
    tags,
    link: String(data.link ?? ""),
    highlight,
    private: bool(data.private),
    coverImage: optionalString(data.coverImage),
    body,
  };
}

function orderedBySlug<T extends { slug: string }>(items: T[], preferredOrder: string[]): T[] {
  const order = new Map(preferredOrder.map((slug, index) => [slug, index]));
  return [...items].sort((a, b) => {
    const left = order.get(a.slug) ?? Number.MAX_SAFE_INTEGER;
    const right = order.get(b.slug) ?? Number.MAX_SAFE_INTEGER;
    if (left !== right) return left - right;
    return a.slug.localeCompare(b.slug);
  });
}

function moduleSources(modules: Record<string, string>): string[] {
  return Object.entries(modules)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, source]) => source);
}

/** content/ 폴더의 원본 묶음. JSON은 파싱한 값, 연구와 프로젝트는 mdx 원문입니다. */
export interface RawContent {
  site: unknown;
  profile: unknown;
  education: unknown;
  skills: unknown;
  starred: unknown;
  order: { research: string[]; projects: string[] };
  research: string[];
  projects: string[];
}

/** 원본 묶음을 검사해 사이트 콘텐츠로 만듭니다. 편집 화면(/admin)이 저장 전 초안에도 같은 검사를 씁니다. */
export function buildBaseContent(raw: RawContent) {
  return validatePortfolioContent({
    site: raw.site,
    profile: raw.profile,
    education: raw.education,
    research: orderedBySlug(raw.research.map(parseResearch), raw.order.research),
    projects: orderedBySlug(raw.projects.map(parseProject), raw.order.projects),
    skills: raw.skills,
    starred: raw.starred,
  });
}

const baseContent = buildBaseContent({
  site,
  profile,
  education,
  skills,
  starred,
  order,
  research: moduleSources(researchModules),
  projects: moduleSources(projectModules),
});

export const portfolioContent = { ...baseContent, skills: knowledgeSkills(baseContent) };

export const englishTranslations = englishTranslationsData as EnglishTranslations;

export { getProfileAvatarUrl } from "./profile";

export type {
  EducationEntry,
  ContentOrder,
  PortfolioContent,
  ProfileContact,
  ProfileContent,
  ProjectEntry,
  ProjectCategory,
  ProjectEvaluation,
  ProjectFocus,
  ProjectMetric,
  ProjectProofLevel,
  PublicationStatus,
  ResearchEntry,
  SkillGroup,
  SiteContent,
  StarredRepo,
  TimelineEntryType,
  TimelineLink,
} from "./types";
