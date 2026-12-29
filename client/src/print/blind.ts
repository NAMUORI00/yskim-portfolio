/*
 * 블라인드 채용용 인쇄본. 개인을 알아볼 수 있는 정보(성명, 사진, 연락처, 학교, 지역, 개인 사이트와
 * 저장소 주소)를 뺀 사본을 만듭니다. 콘텐츠 파일은 그대로 두고 인쇄본에 넘기는 데이터만 바꿉니다.
 */
import type { Portfolio } from "@/site/schema";

/** 앞에서부터 차례로 적용합니다. 긴 이름을 먼저 일반 표현으로 바꾸고, 남은 지역 이름은 마지막에 가립니다. */
const RULES: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ""],
  [/(?:https?:\/\/)?(?:[\w-]+\.)*namuori\.net[^\s,)]*/gi, ""],
  [/(?:https?:\/\/)?(?:github\.com\/NAMUORI00|namuori00\.github\.io)[^\s,)]*/gi, ""],
  [/NAMUORI00/gi, ""],
  [/김유석|KIM YUSEOK/gi, "지원자"],
  [/제주대학교 (?:일반)?대학원/g, "대학원"],
  [/제주대학교 (컴퓨터공학과)/g, "$1"],
  [/제주대학교/g, "대학교"],
  [/안동대, 제주대 연계 캡스톤/g, "대학 연계 캡스톤"],
  [/안동대|제주대/g, "대학"],
  [/제주산업/g, "지역산업"],
  [/제주관광공사/g, "지역 관광공사"],
  [/제주(?:특별자치)?도/g, "지역"],
  [/제주|안동/g, "지역"],
];

export function blindText(text: string): string {
  return RULES.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text)
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function blindDeep<T>(value: T): T {
  if (typeof value === "string") return blindText(value) as T;
  if (Array.isArray(value)) return value.map(item => blindDeep(item)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blindDeep(item)])) as T;
  return value;
}

/** 이름, 사진, 연락처, 사이트와 저장소 링크를 비우고 논문은 DOI 만 남깁니다. */
export function blindContent(content: Portfolio): Portfolio {
  const out = blindDeep(content);
  return {
    ...out,
    site: { ...out.site, title: "포트폴리오", url: "" },
    profile: { ...out.profile, name: "", avatar: "", contacts: [] },
    projects: out.projects.map(project => ({ ...project, links: project.links.filter(link => link.href.startsWith("https://doi.org/")) })),
    others: out.others.map(({ href: _, ...item }) => item),
    awards: out.awards.map(({ href: _, ...item }) => item),
  };
}
