/*
 * 포트폴리오 보기(/portfolio)가 그리는 자료.
 * 인쇄본(/print)과 같은 원본(content/print.json과 사이트 콘텐츠)을 printModel로 읽어,
 * 화면이 그대로 그릴 수 있는 값으로 정리합니다. 문구는 여기서 새로 쓰지 않습니다.
 */
import type { ProfileContact, SkillGroup } from "@/content/types";
import {
  aboutParagraphs,
  careers,
  degrees,
  normalSource,
  plain,
  printItems,
  projectBySlug,
  publications,
  repoUrl,
  sectionText,
  type CareerRow,
  type FlowFigure,
  type PrintSource,
  type ResultRow,
} from "@/print/printModel";

export interface TitledText {
  title: string;
  text: string;
}

export interface CaseView {
  slug: string;
  title: string;
  status: string;
  summary: string;
  problem: string;
  approach: string;
  period: string;
  role: string;
  tags: string[];
  figure: FlowFigure;
  resultsTitle: string;
  results: ResultRow[];
  evaluation: TitledText[];
  checks: { title: string; env: string; text: string }[];
  scope: string;
  paper: string;
  /** 공개 저장소 주소. 비공개이거나 없으면 빈 값 */
  repo: string;
  privateRepo: boolean;
  /** 논문 DOI 주소 */
  doi: string;
  /** 홈의 설계 보기(프로젝트 자세히 보기)를 열 수 있는지 */
  hasDesign: boolean;
}

export interface EngineeringView {
  slug: string;
  title: string;
  meta: string;
  text: string;
  steps: string[];
  figure?: FlowFigure;
  /** 구조도가 있는 항목은 사이트 프로젝트의 역할과 사용 기술을 함께 보여 줍니다. */
  role: string;
  tags: string[];
  repo: string;
  hasDesign: boolean;
}

export interface PaperView {
  kind: string;
  title: string;
  venue: string;
  period: string;
  doi: string;
  doiHref: string;
  /** 대표 연구 번호 (1부터). 없으면 0 */
  caseNo: number;
}

export interface PortfolioViewModel {
  hero: {
    name: string;
    romanizedName: string;
    affiliation: string;
    role: string;
    lead: string;
    status: string;
    contacts: ProfileContact[];
    facts: { value: string; unit: string; label: string; note: string }[];
  };
  about: { lead: string; paragraphs: string[]; principles: TitledText[] };
  overview: {
    title: string;
    lead: string;
    question: TitledText;
    lanes: { input: TitledText; module: TitledText & { status: string; slug: string; caseNo: number } }[];
    outputs: TitledText[];
    caption: string;
  };
  cases: CaseView[];
  /** 사이트에 공개한 전체 프로젝트 수 */
  projectCount: number;
  engineering: { title: string; items: EngineeringView[] };
  records: {
    papers: PaperView[];
    careers: CareerRow[];
    degrees: { period: string; title: string; detail: string[] }[];
    language: string;
    awardsTitle: string;
    awardsLead: string;
    awards: { date: string; prize: string; event: string; title: string; role: string; tech: string }[];
  };
  skills: SkillGroup[];
}

const DOI = /^https:\/\/doi\.org\//;

export function buildPortfolioView(src: PrintSource = normalSource): PortfolioViewModel {
  const { content, print } = src;
  const items = printItems(undefined, src);
  const caseNo = (slug: string) => items.findIndex(item => item.slug === slug) + 1;
  const papers = publications(src);

  const cases = items.flatMap((item): CaseView[] => {
    if (item.kind !== "curated") return [];
    const project = item.project;
    const source = projectBySlug(project.slug, src);
    const record = print.records.papers.find(paper => paper.project === project.slug);
    const paper = papers.find(entry => entry.id === record?.id);
    return [
      {
        slug: project.slug,
        title: project.title,
        status: project.status,
        summary: project.summary,
        problem: project.problem,
        approach: project.approach,
        period: project.period ?? source?.period ?? "",
        role: project.role ?? (source ? sectionText(source.body, "맡은 역할") : ""),
        tags: source?.tags ?? [],
        figure: project.figure,
        resultsTitle: project.resultsTitle ?? "",
        results: project.results,
        evaluation: project.evaluation ?? [],
        checks: project.checks ?? [],
        scope: project.scope ?? "",
        paper: project.paper ?? "",
        repo: repoUrl(project, src),
        privateRepo: Boolean(source?.private),
        doi: paper?.links.find(link => DOI.test(link.href))?.href ?? "",
        hasDesign: Boolean(source),
      },
    ];
  });

  const shown = new Set(cases.map(item => item.slug));
  const engineering = print.engineering.items
    .filter(item => !shown.has(item.slug))
    .map((item): EngineeringView => {
      const source = projectBySlug(item.slug, src);
      return {
        ...item,
        role: item.figure && source ? sectionText(source.body, "맡은 역할") : "",
        tags: item.figure ? (source?.tags ?? []) : [],
        repo: source && !source.private && !src.blind ? source.link : "",
        hasDesign: Boolean(source),
      };
    });

  return {
    hero: {
      name: content.profile.name,
      romanizedName: content.profile.romanizedName,
      affiliation: print.cover.affiliation,
      role: print.cover.role,
      lead: print.cover.introduction,
      status: content.profile.status,
      contacts: content.profile.contacts,
      facts: print.cover.facts,
    },
    about: {
      lead: content.profile.summaryLead,
      paragraphs: aboutParagraphs(src),
      principles: print.about.principles,
    },
    overview: {
      title: print.research.title,
      lead: print.research.lead,
      question: print.research.question,
      lanes: print.research.lanes.map(lane => ({
        input: lane.input,
        module: {
          title: lane.module.title,
          text: lane.module.text,
          status: lane.module.status,
          slug: lane.module.project,
          caseNo: caseNo(lane.module.project),
        },
      })),
      outputs: print.research.outputs,
      caption: print.research.caption,
    },
    cases,
    projectCount: content.projects.filter(project => project.status === "published").length,
    engineering: { title: print.engineering.title, items: engineering },
    records: {
      papers: [
        ...print.records.papers.flatMap((item): PaperView[] => {
          const paper = papers.find(entry => entry.id === item.id);
          if (!paper) return [];
          const doiHref = paper.links.find(link => DOI.test(link.href))?.href ?? "";
          return [
            {
              kind: item.kind,
              title: paper.degree,
              venue: plain(paper.school).replace(/, 제1저자$/, ""),
              period: paper.period,
              doi: doiHref.replace(DOI, ""),
              doiHref,
              caseNo: caseNo(item.project),
            },
          ];
        }),
        {
          kind: print.records.thesis.kind,
          title: print.records.thesis.title,
          venue: print.records.thesis.status,
          period: print.records.thesis.period,
          doi: "",
          doiHref: "",
          caseNo: 0,
        },
      ],
      careers: careers(src),
      degrees: degrees(src).map(entry => ({
        period: entry.period.replace(" — ", " ~ ").replace(/\s*졸업 예정/, ""),
        title: `${entry.school} ${entry.degree}`,
        detail: [
          /졸업 예정/.test(entry.period) ? "졸업 예정" : "",
          entry.note.match(/[^,.]*복수전공/)?.[0].trim() ?? "",
          ...entry.bullets.filter(bullet => bullet.startsWith("학점")),
        ].filter(Boolean),
      })),
      language: print.records.language,
      awardsTitle: print.undergraduate.title,
      awardsLead: print.undergraduate.lead,
      awards: print.undergraduate.awards,
    },
    skills: print.records.skills,
  };
}

/** 한국어 원문을 열쇠로 쓰는 영어 사전 (content/i18n/print.en.json) */
export type PrintDictionary = Record<string, string>;

/**
 * 보기 자료의 글을 사전으로 옮깁니다. 사전에 없는 글은 한국어 그대로 둡니다.
 * 한국어 원문을 고치면 열쇠가 맞지 않아 그 글만 한국어로 돌아가므로, 낡은 번역이 남지 않습니다.
 */
export function translateView<T>(value: T, dictionary: PrintDictionary): T {
  if (typeof value === "string") return (Object.hasOwn(dictionary, value) ? dictionary[value] : value) as T;
  if (Array.isArray(value)) return value.map(item => translateView(item, dictionary)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translateView(item, dictionary)])) as T;
  return value;
}

/** 주소처럼 옮기지 않는 값의 자리 */
const UNTRANSLATED_KEYS = new Set(["slug", "href", "repo", "doi", "doiHref", "id", "type"]);

/** 보기에 나오는 한글 문장 가운데 영어 사전에 없는 것 (편집 화면의 번역 점검에 씁니다) */
export function untranslatedStrings(view: PortfolioViewModel, dictionary: PrintDictionary): string[] {
  const missing = new Set<string>();
  const visit = (value: unknown, key: string) => {
    if (typeof value === "string") {
      if (!UNTRANSLATED_KEYS.has(key) && /[가-힣]/.test(value) && !Object.hasOwn(dictionary, value)) missing.add(value);
    } else if (Array.isArray(value)) value.forEach(item => visit(item, key));
    else if (value && typeof value === "object") for (const [k, item] of Object.entries(value)) visit(item, k);
  };
  visit(view, "");
  return Array.from(missing);
}
