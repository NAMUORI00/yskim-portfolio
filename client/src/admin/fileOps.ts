/*
 * 새 프로젝트 글 만들기.
 * 초안(draft) 상태의 mdx 파일과 표시 순서(order.json)의 자리를 함께 만듭니다. 초안은 사이트에 나오지 않으므로,
 * 글을 채우고 근거를 단 뒤 status 를 published 로 바꿔 공개합니다.
 */
import { matchEol, serializeJson } from "./contentFiles";
import { mdxPaths, PATHS, type Files } from "./draft";

export interface NewProject {
  slug: string;
  name: string;
  period: string;
  desc: string;
}

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const LINE_BREAK = /[\r\n]/;

export function projectPath(slug: string): string {
  return `content/projects/${slug}.mdx`;
}

/** 만들 수 없는 이유. 문제가 없으면 null. */
export function newProjectProblem(draft: Files, input: NewProject): string | null {
  const slug = input.slug.trim();
  if (!SLUG.test(slug)) return "slug 는 영문 소문자, 숫자, 하이픈으로 적습니다";
  if (draft[projectPath(slug)] !== undefined) return "같은 slug 의 프로젝트가 이미 있습니다";
  const values = [input.name, input.period, input.desc];
  if (values.some(value => !value.trim())) return "이름, 기간, 한 줄 설명이 필요합니다";
  if (values.some(value => LINE_BREAK.test(value))) return "이름, 기간, 한 줄 설명은 한 줄로 적습니다";
  return null;
}

/** 초안 프로젝트 글 하나를 더한 새 초안을 돌려줍니다. 넘겨받은 초안은 바꾸지 않습니다. */
export function newProjectFile(draft: Files, input: NewProject): Files {
  const problem = newProjectProblem(draft, input);
  if (problem) throw new Error(problem);
  const slug = input.slug.trim();
  const desc = input.desc.trim();
  const text = [
    "---",
    `slug: ${slug}`,
    `name: ${input.name.trim()}`,
    `period: ${input.period.trim()}`,
    "status: draft",
    `desc: ${desc}`,
    "category: toy",
    "focus: experiment",
    "proofLevel: exploration",
    "tags:",
    'link: ""',
    "highlight: false",
    "private: false",
    "---",
    "",
    desc,
    "",
    "",
    "## 맡은 역할",
    "",
    "",
    "## 구현한 기능",
    "",
    "",
    "## 결과",
    "",
    "",
    "## 사용 기술",
    "",
  ].join("\n");

  const files = { ...draft };
  // 줄바꿈은 이미 있는 프로젝트 글을 따릅니다.
  files[projectPath(slug)] = matchEol(text, draft[mdxPaths(draft, "projects")[0] ?? ""]);
  const order = JSON.parse(files[PATHS.order]) as { projects: string[] } & Record<string, unknown>;
  if (!order.projects.includes(slug)) files[PATHS.order] = serializeJson({ ...order, projects: [...order.projects, slug] }, files[PATHS.order]);
  return files;
}
