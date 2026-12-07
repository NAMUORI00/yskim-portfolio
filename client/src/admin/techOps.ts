/*
 * 기술 추가와 삭제.
 * 사이트의 기술 스택은 지식 목록(catalog.json)의 항목 가운데 근거 문장이 있는 것만 보여 주므로,
 * 기술 하나를 더하려면 지식 항목, 근거, 목록 자리(skills.json)를 함께 고쳐야 합니다. 그 묶음을 한 번에 처리합니다.
 */
import { materializeKnowledge } from "@/content/knowledge";
import type { KnowledgeRecord } from "@/content/types";
import { readKnowledgeLine, replaceKnowledgeLine, serializeJson } from "./contentFiles";
import { mdxPaths, PATHS, type DraftCheck, type Files } from "./draft";

export type EvidenceMode = "built" | "studied" | "interest";

export interface TechInput {
  name: string;
  id: string;
  domain: string;
  whatKo: string;
  whatEn: string;
  /** skills.json 의 묶음 번호. -1 이면 목록에 적지 않고 분야에 맞는 묶음 끝에 자동으로 붙습니다. */
  group: number;
  /** 근거. "listed" 는 기술 목록에만 올린 항목(직접 쓴 근거 문장 없음)입니다. */
  evidence: "listed" | { source: string; quote: string; mode: EvidenceMode };
  /** print.json records.skills 의 묶음 번호. -1 이면 넣지 않습니다. */
  printGroup: number;
}

interface CatalogNode {
  id: string;
  kind: string;
  domain: string;
  label: { ko: string; en: string };
  stack?: string;
  what: { ko: string; en: string };
}
interface CatalogFile {
  nodes: CatalogNode[];
  [key: string]: unknown;
}
interface Group {
  label: string;
  items: string[];
}

const LISTED_SOURCE = "stack:skills";

function parse<T>(files: Files, path: string): T {
  return JSON.parse(files[path]) as T;
}

function put(files: Files, path: string, value: unknown): void {
  files[path] = serializeJson(value, files[path]);
}

/** 이름에서 지식 id 를 만듭니다 (영문 소문자, 숫자, 하이픈). */
export function techId(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\+/g, "p")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** 근거 출처의 원문. 지식 검사가 근거 문장을 찾는 글과 같습니다. */
export function evidenceText(source: string, check: DraftCheck, files: Files, reference: Files): string {
  const [kind, slug] = source.split(":");
  if (kind === "project" || kind === "research") {
    const text = files[`content/${kind === "project" ? "projects" : "research"}/${slug}.mdx`] ?? "";
    return text.replace(/\r\n/g, "\n").replace(/^knowledge:.*$/m, "");
  }
  const entry = check.content?.education.find(item => item.id === source);
  if (entry) {
    const { knowledge: _knowledge, ...rest } = entry;
    return Object.values(rest)
      .flat()
      .filter((value): value is string => typeof value === "string")
      .join("\n");
  }
  const definition = check.sources?.catalog.sources.find(item => item.id === source);
  return (definition?.files ?? []).map(path => (files[path] ?? reference[path] ?? "").replace(/\r\n/g, "\n")).join("\n");
}

/** 출처의 글에서 기술 이름이 들어 있는 줄. 근거 문장 후보로 보여 줍니다. */
export function quoteCandidates(text: string, name: string): string[] {
  const needle = name.trim().toLowerCase();
  if (!needle) return [];
  const lines = text
    .split("\n")
    // 목록 표시와 제목 표시는 떼어 냅니다. 앞부분만 자르므로 남은 글은 여전히 원문에 그대로 있습니다.
    .map(line => line.trim().replace(/^(?:[-*>]|#{1,6})\s+/, ""))
    .filter(line => line.length > 0 && line.length <= 240 && line.toLowerCase().includes(needle));
  return Array.from(new Set(lines)).slice(0, 12);
}

export interface EvidenceChoice {
  value: string;
  label: string;
}

/** 근거 출처로 고를 수 있는 것: 공개한 프로젝트와 연구, id 가 있는 이력 */
export function evidenceChoices(check: DraftCheck): EvidenceChoice[] {
  if (!check.content) return [];
  return [
    ...check.content.projects.filter(item => item.status === "published").map(item => ({ value: `project:${item.slug}`, label: `프로젝트: ${item.name}` })),
    ...check.content.research.filter(item => item.status === "published").map(item => ({ value: `research:${item.slug}`, label: `연구 관심: ${item.title}` })),
    ...check.content.education.filter(item => item.id && item.status === "published").map(item => ({ value: item.id as string, label: `이력: ${item.degree}` })),
  ];
}

function addClaim(files: Files, source: string, claim: KnowledgeRecord["claims"][number]): void {
  const [kind, slug] = source.split(":");
  if (kind === "project" || kind === "research") {
    const path = `content/${kind === "project" ? "projects" : "research"}/${slug}.mdx`;
    if (files[path] === undefined) throw new Error(`없는 출처입니다: ${source}`);
    const knowledge = (readKnowledgeLine(files[path]) as KnowledgeRecord | null) ?? { claims: [], relations: [] };
    knowledge.claims.push(claim);
    files[path] = replaceKnowledgeLine(files[path], knowledge);
    return;
  }
  const education = parse<{ id?: string; knowledge?: KnowledgeRecord }[]>(files, PATHS.education);
  const entry = education.find(item => item.id === source);
  if (entry) {
    entry.knowledge ??= { claims: [], relations: [] };
    entry.knowledge.claims.push(claim);
    put(files, PATHS.education, education);
    return;
  }
  const supplemental = parse<Record<string, KnowledgeRecord>>(files, PATHS.supplemental);
  supplemental[source] ??= { claims: [], relations: [] };
  supplemental[source].claims.push(claim);
  put(files, PATHS.supplemental, supplemental);
}

/** 기술 하나를 더한 새 초안을 돌려줍니다. 넘겨받은 초안은 바꾸지 않습니다. */
export function addTech(draft: Files, input: TechInput): Files {
  const files = { ...draft };
  const name = input.name.trim();
  const id = input.id.trim();
  if (!name || !id) throw new Error("이름과 id 가 필요합니다");

  const catalog = parse<CatalogFile>(files, PATHS.catalog);
  const node: CatalogNode = {
    id,
    kind: "tech",
    domain: input.domain,
    label: { ko: name, en: name },
    stack: name,
    what: { ko: input.whatKo.trim(), en: input.whatEn.trim() || input.whatKo.trim() },
  };
  // 같은 분야의 마지막 항목 뒤에 넣어 파일의 묶음 순서를 지킵니다.
  let at = -1;
  catalog.nodes.forEach((item, index) => {
    if (item.domain === input.domain) at = index;
  });
  catalog.nodes.splice(at === -1 ? catalog.nodes.length : at + 1, 0, node);
  put(files, PATHS.catalog, catalog);

  if (input.group >= 0 || input.evidence === "listed") {
    const groups = parse<Group[]>(files, PATHS.skills);
    const group = groups[input.group >= 0 ? input.group : 0];
    if (!group) throw new Error("없는 기술 묶음입니다");
    if (!group.items.includes(name)) group.items.push(name);
    put(files, PATHS.skills, groups);
  }

  if (input.evidence === "listed") addClaim(files, LISTED_SOURCE, { node: id, mode: "listed", quote: JSON.stringify(name) });
  else addClaim(files, input.evidence.source, { node: id, mode: input.evidence.mode, quote: input.evidence.quote });

  if (input.printGroup >= 0) {
    const print = parse<{ records: { skills: Group[] } }>(files, PATHS.print);
    const group = print.records.skills[input.printGroup];
    if (!group) throw new Error("없는 PDF 기술 묶음입니다");
    if (!group.items.includes(name)) group.items.push(name);
    put(files, PATHS.print, print);
  }
  return files;
}

export interface EvidenceInput {
  /** 지식 목록의 항목 id */
  node: string;
  source: string;
  quote: string;
  mode: EvidenceMode;
}

function claimsOf(files: Files, source: string): KnowledgeRecord["claims"] {
  const [kind, slug] = source.split(":");
  if (kind === "project" || kind === "research") {
    const text = files[`content/${kind === "project" ? "projects" : "research"}/${slug}.mdx`];
    return (text === undefined ? null : (readKnowledgeLine(text) as KnowledgeRecord | null))?.claims ?? [];
  }
  const entry = parse<{ id?: string; knowledge?: KnowledgeRecord }[]>(files, PATHS.education).find(item => item.id === source);
  if (entry) return entry.knowledge?.claims ?? [];
  return parse<Record<string, KnowledgeRecord>>(files, PATHS.supplemental)[source]?.claims ?? [];
}

/**
 * 이미 지식 목록에 있는 항목에 근거 문장 하나를 더한 새 초안을 돌려줍니다.
 * 새 프로젝트에서 있던 기술을 다시 썼을 때, 그 프로젝트의 글을 근거로 답니다.
 */
export function addEvidence(draft: Files, input: EvidenceInput): Files {
  const files = { ...draft };
  const catalog = parse<CatalogFile>(files, PATHS.catalog);
  if (!catalog.nodes.some(item => item.id === input.node)) throw new Error(`지식 목록에 없는 항목입니다: ${input.node}`);
  if (claimsOf(files, input.source).some(claim => claim.node === input.node && claim.quote === input.quote)) throw new Error("이 출처에 같은 근거 문장이 이미 있습니다");
  addClaim(files, input.source, { node: input.node, mode: input.mode, quote: input.quote });
  return files;
}

export interface NodeChoice {
  id: string;
  name: string;
  kind: string;
}

const KIND_LABEL: Record<string, string> = { tech: "기술", concept: "개념", method: "방법" };

/** 근거를 달 수 있는 지식 항목. 기술을 앞에 둡니다. */
export function nodeChoices(check: DraftCheck): NodeChoice[] {
  const nodes = (check.sources?.catalog.nodes ?? []).map(node => ({ id: node.id, name: node.stack ?? node.label.ko, kind: KIND_LABEL[node.kind] ?? node.kind }));
  return [...nodes.filter(node => node.kind === "기술"), ...nodes.filter(node => node.kind !== "기술")];
}

function without(record: KnowledgeRecord, id: string): KnowledgeRecord | null {
  const claims = record.claims.filter(claim => claim.node !== id);
  const relations = record.relations.filter(edge => edge.from !== id && edge.to !== id);
  if (claims.length === record.claims.length && relations.length === record.relations.length) return null;
  return { ...record, claims, relations };
}

/** 기술 하나와 그 근거, 관계, 목록 자리를 지운 새 초안을 돌려줍니다. alsoPrint 이면 PDF 기술 표에서도 뺍니다. */
export function removeTech(draft: Files, id: string, alsoPrint = false): Files {
  const files = { ...draft };
  const catalog = parse<CatalogFile>(files, PATHS.catalog);
  const node = catalog.nodes.find(item => item.id === id);
  if (!node) throw new Error(`지식 목록에 없는 항목입니다: ${id}`);
  const name = node.stack ?? node.label.ko;
  catalog.nodes = catalog.nodes.filter(item => item.id !== id);
  put(files, PATHS.catalog, catalog);

  const supplemental = parse<Record<string, KnowledgeRecord>>(files, PATHS.supplemental);
  let touched = false;
  for (const [source, record] of Object.entries(supplemental)) {
    const next = without(record, id);
    if (next) {
      // 이 기술의 근거만 있던 출처는 빈 기록을 남기지 않습니다.
      if (next.claims.length || next.relations.length) supplemental[source] = next;
      else delete supplemental[source];
      touched = true;
    }
  }
  if (touched) put(files, PATHS.supplemental, supplemental);

  const education = parse<{ knowledge?: KnowledgeRecord }[]>(files, PATHS.education);
  touched = false;
  for (const entry of education) {
    const next = entry.knowledge ? without(entry.knowledge, id) : null;
    if (next) {
      entry.knowledge = next;
      touched = true;
    }
  }
  if (touched) put(files, PATHS.education, education);

  for (const kind of ["projects", "research"] as const)
    for (const path of mdxPaths(files, kind)) {
      const knowledge = readKnowledgeLine(files[path]) as KnowledgeRecord | null;
      const next = knowledge ? without(knowledge, id) : null;
      if (next) files[path] = replaceKnowledgeLine(files[path], next);
    }

  const groups = parse<Group[]>(files, PATHS.skills);
  if (groups.some(group => group.items.includes(name))) {
    put(
      files,
      PATHS.skills,
      groups.map(group => ({ ...group, items: group.items.filter(item => item !== name) }))
    );
  }

  if (alsoPrint) {
    const print = parse<{ records: { skills: Group[] } }>(files, PATHS.print);
    if (print.records.skills.some(group => group.items.includes(name))) {
      print.records.skills = print.records.skills.map(group => ({ ...group, items: group.items.filter(item => item !== name) }));
      put(files, PATHS.print, print);
    }
  }
  return files;
}

export interface TechRow {
  id: string;
  name: string;
  domain: string;
  /** 공개된 근거 수 */
  claims: number;
  /** 근거 출처 id */
  sources: string[];
  /** 근거가 기술 목록 등재(listed)뿐인지 */
  listedOnly: boolean;
}

/** 지식 목록의 기술 항목과 근거 수. 근거가 0이면 사이트 기술 스택에 나오지 않습니다. */
export function techRows(check: DraftCheck): TechRow[] {
  if (!check.content || !check.sources) return [];
  return materializeKnowledge(check.content, check.sources)
    .nodes.filter(node => node.stack || node.kind === "tech")
    .map(node => ({
      id: node.id,
      name: node.stack ?? node.label.ko,
      domain: node.domain,
      claims: node.claims.length,
      sources: Array.from(new Set(node.claims.map(claim => claim.source))),
      listedOnly: node.claims.length > 0 && node.claims.every(claim => claim.mode === "listed"),
    }));
}
