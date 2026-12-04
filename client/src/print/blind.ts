/*
 * 블라인드 채용용 인쇄본. 공공기관 블라인드 채용 기준에 따라 개인을 알아볼 수 있는 정보
 * (성명, 사진, 연락처, 학교, 지역, 개인 사이트와 저장소 주소)를 뺀 판을 만듭니다.
 * 사이트 원문은 그대로 두고, 인쇄본에 넘기는 데이터만 바꿉니다.
 */
import type { PortfolioContent } from "@/content/types";

/** 표지 아래에 두는 안내 한 줄 */
export const BLIND_NOTICE = "성명, 사진, 연락처, 학교, 지역 등 개인 정보는 블라인드 채용 기준에 따라 싣지 않았습니다.";

/** 블라인드 판의 문서 제목 (PDF 제목) */
export const BLIND_TITLE = "포트폴리오";

/** 앞에서부터 차례로 적용합니다. 긴 고유명사를 먼저 일반 표현으로 바꾸고, 남은 지역 이름은 마지막에 가립니다. */
const RULES: [RegExp, string][] = [
  // 이메일과 개인 사이트, 저장소 주소
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ""],
  [/(?:https?:\/\/)?(?:[\w-]+\.)*namuori\.net[^\s,)]*/gi, ""],
  [/(?:https?:\/\/)?github\.com\/NAMUORI00[^\s,)]*/gi, ""],
  [/NAMUORI00/gi, ""],
  // 성명
  [/김유석|KIM YUSEOK|Kim Yuseok|YUSEOK/gi, "지원자"],
  // 학교와 연구실
  [/제주대학교 일반대학원/g, "대학원"],
  [/제주대학교 (컴퓨터공학과)/g, "$1"],
  [/제주대학교/g, "대학교"],
  [/제주과학고등학교/g, "과학고등학교"],
  [/제주중학교/g, "중학교"],
  [/안동대, 제주대 연계 캡스톤/g, "대학 연계 캡스톤"],
  [/안동대|제주대/g, "대학"],
  // 지역이 드러나는 과제와 기관
  [/교육부 RISE 제주산업 AX/g, "교육부 RISE 지역산업 AX"],
  [/제주관광공사 (2021 스마트 빅데이터 해커톤)/g, "$1(지역 관광공사 주관)"],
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

/** 객체 안의 모든 글을 블라인드 규칙으로 바꾼 사본을 만듭니다. */
export function blindDeep<T>(value: T): T {
  if (typeof value === "string") return blindText(value) as T;
  if (Array.isArray(value)) return value.map(item => blindDeep(item)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, blindDeep(item)])) as T;
  return value;
}

const isDoi = (href: string) => /^https:\/\/doi\.org\//.test(href);

/** 인쇄본에 쓰는 사이트 콘텐츠의 블라인드 사본. 성명, 연락처, 사이트 주소, 저장소 링크를 비웁니다. */
export function blindContent(content: PortfolioContent): PortfolioContent {
  const out = blindDeep(content);
  return {
    ...out,
    site: { ...out.site, url: "" },
    profile: { ...out.profile, name: "", romanizedName: "", avatarUrl: "", contacts: [] },
    education: out.education.map((entry, index) => ({
      ...entry,
      // 논문은 DOI만 남기고, 링크 글은 DOI 번호로만 씁니다.
      links: content.education[index].links.filter(link => isDoi(link.href)).map(link => ({ label: link.href.replace(/^https:\/\/doi\.org\//, "DOI "), href: link.href })),
    })),
    projects: out.projects.map(project => ({ ...project, link: "" })),
  };
}
