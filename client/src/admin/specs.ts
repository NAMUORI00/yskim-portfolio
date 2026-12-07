/*
 * 편집 폼의 칸 정의. 파일의 구조를 그대로 따릅니다.
 *   content/print.json       포트폴리오 보기(/portfolio)와 PDF 포트폴리오(/print)의 글
 *   content/profile.json     이름, 상태, 자기소개, 연락처
 *   content/education.json   논문, 경력, 학력, 수상 기록
 *   content/order.json       홈에서 프로젝트와 연구 관심이 나오는 순서
 * 칸을 더하려면 형식 검사(print/printSchema.ts, content/schema.ts)에도 같은 열쇠를 더합니다.
 */
import { group, long, optional, text, type Field } from "./forms";

type Item = Record<string, unknown>;
const str = (value: unknown): string => (typeof value === "string" ? value : "");

const titled = (first = "제목", second = "설명") => group("", { title: text(first), text: long(second) });
const projectSelect = (label: string, empty?: string): Field => ({ kind: "select", label, options: context => context.projects, ...(empty !== undefined ? { empty } : {}) });

const node = group("상자", {
  title: text("상자 이름"),
  sub: optional("상자 아래 작은 글"),
  highlight: { kind: "bool", label: "핵심 단계로 강조", optional: true },
  note: long("눌렀을 때 나오는 설명", { optional: true, help: "포트폴리오 보기에서만 보입니다. PDF에는 나오지 않습니다." }),
});

const figure = (more: Partial<Extract<Field, { kind: "object" }>> = {}) =>
  group(
    "구조도",
    {
      caption: text("그림 제목"),
      boundary: optional("점선 테두리 이름", { help: "상자 전체를 감싸는 테두리가 필요할 때만 적습니다. 예: 안드로이드 기기 안" }),
      rows: {
        kind: "list",
        label: "줄",
        add: "줄 추가",
        title: (row, index) => str(row.label) || `${index + 1}번째 줄`,
        make: () => ({ label: "", nodes: [{ title: "" }] }),
        item: group("줄", {
          label: text("줄 이름", { help: "줄이 하나면 비워 둡니다." }),
          nodes: { kind: "list", label: "상자", add: "상자 추가", title: item => str(item.title), make: () => ({ title: "" }), item: node },
        }),
      },
      fallback: group(
        "전환 경로",
        {
          row: { kind: "number", label: "줄 번호 (0부터)" },
          node: { kind: "number", label: "상자 번호 (0부터)" },
          title: text("이름"),
          text: long("설명"),
        },
        { optional: true, make: () => ({ row: 0, node: 0, title: "", text: "" }), help: "어느 상자에서 다른 길로 바뀌는지 적습니다." }
      ),
      outcomeLabel: optional("갈림 이름", { help: "마지막에 두 갈래로 나뉠 때 그 기준을 적습니다." }),
      outcomes: {
        kind: "list",
        label: "갈림 결과",
        optional: true,
        add: "갈림 결과 추가",
        title: item => str(item.title),
        make: () => ({ title: "", text: "" }),
        item: group("결과", { title: text("이름"), text: text("조건"), note: long("눌렀을 때 나오는 설명", { optional: true }) }),
      },
      example: group(
        "예시 표",
        {
          changed: text("바뀐 센서"),
          sentences: {
            kind: "list",
            label: "문장",
            add: "문장 추가",
            title: item => str(item.sensor),
            make: () => ({ sensor: "", before: "" }),
            item: group("문장", { sensor: text("센서"), before: long("바뀌기 전 문장"), after: long("바뀐 뒤 문장", { optional: true, help: "바뀐 센서의 문장에만 적습니다." }) }),
          },
        },
        { optional: true, make: () => ({ changed: "", sentences: [{ sensor: "", before: "" }] }) }
      ),
    },
    more
  );

const emptyFigure = (): Item => ({ caption: "", rows: [{ label: "", nodes: [{ title: "" }] }] });

const project = group("대표 프로젝트", {
  slug: projectSelect("사이트의 프로젝트"),
  title: text("제목"),
  tocTitle: optional("차례에 쓸 짧은 제목"),
  status: text("상태", { help: "예: KCI 학술지 게재, 제1저자" }),
  period: optional("기간", { help: "비우면 사이트 프로젝트의 기간을 씁니다." }),
  role: optional("맡은 역할", { help: "비우면 사이트 프로젝트의 맡은 역할 절을 씁니다." }),
  summary: long("요약"),
  problem: long("문제"),
  approach: long("접근"),
  figure: figure(),
  resultsTitle: optional("결과 표 제목", { help: "모든 행의 비교 기준이 같을 때 여기에 한 번만 적습니다." }),
  results: {
    kind: "list",
    label: "결과 표",
    add: "결과 행 추가",
    title: item => str(item.metric),
    make: () => ({ metric: "", baseline: "", before: "", after: "" }),
    item: group("행", { metric: text("지표"), baseline: text("비교 기준"), before: optional("기존 값"), after: text("결과 값") }),
  },
  evaluation: {
    kind: "list",
    label: "평가 설계",
    optional: true,
    add: "평가 설계 행 추가",
    title: item => str(item.title),
    make: () => ({ title: "", text: "" }),
    item: titled("항목", "내용"),
  },
  checks: {
    kind: "list",
    label: "검증 범위 표",
    optional: true,
    add: "검증 행 추가",
    title: item => str(item.title),
    make: () => ({ title: "", env: "", text: "" }),
    item: group("행", { title: text("구분"), env: text("실행 환경"), text: long("확인한 내용") }),
  },
  scope: long("검증 범위 문장", { optional: true }),
  paper: long("논문 서지", { optional: true }),
  repo: optional("저장소 이름", { help: "비우면 사이트 프로젝트의 링크를 씁니다." }),
});

export interface Section {
  id: string;
  label: string;
  /** print.json 안의 열쇠 경로 */
  path: string[];
  field: Field;
  help?: string;
}

/** 포트폴리오 보기와 PDF 의 편집 구역 */
export const printSections: Section[] = [
  {
    id: "cover",
    label: "표지와 첫 화면",
    path: ["cover"],
    field: group("표지와 첫 화면", {
      affiliation: text("소속"),
      role: text("역할 한 줄"),
      introduction: long("소개 문단"),
      facts: {
        kind: "list",
        label: "사실 표",
        add: "사실 추가",
        title: item => `${str(item.label)} ${str(item.value)}${str(item.unit)}`,
        make: () => ({ value: "", unit: "", label: "", note: "" }),
        item: group("사실", { label: text("이름"), value: text("값"), unit: text("단위"), note: text("덧붙임") }),
      },
    }),
  },
  {
    id: "about",
    label: "소개와 일하는 방식",
    path: ["about"],
    help: "자기소개 문단은 프로필(content/profile.json)에서 고칩니다.",
    field: group("소개와 일하는 방식", {
      principles: { kind: "list", label: "일하는 방식", add: "항목 추가", title: item => str(item.title), make: () => ({ title: "", text: "" }), item: titled() },
      omitSentences: { kind: "strings", label: "자기소개에서 빼는 문장", multiline: true, help: "사이트 자기소개에 있는 문장과 글자가 같아야 합니다.", add: "문장 추가" },
      timeline: {
        kind: "list",
        label: "PDF 자기소개 쪽의 연표",
        add: "연표 항목 추가",
        title: item => `${str(item.when)} ${str(item.what)}`,
        make: () => ({ when: "", what: "", detail: "" }),
        item: group("항목", { when: text("때"), what: text("한 일"), detail: text("덧붙임") }),
      },
    }),
  },
  {
    id: "research",
    label: "연구 개요",
    path: ["research"],
    field: group("연구 개요", {
      title: text("제목"),
      lead: long("머리 문단"),
      question: group("질문 상자", { title: text("이름"), text: text("작은 글") }),
      lanes: {
        kind: "list",
        label: "입력과 모듈",
        add: "줄 추가",
        title: item => `${str((item.input as Item | undefined)?.title)} → ${str((item.module as Item | undefined)?.title)}`,
        make: () => ({ input: { title: "", text: "" }, module: { title: "", text: "", status: "", project: "" } }),
        item: group("줄", {
          input: group("입력", { title: text("이름"), text: text("작은 글") }),
          module: group("모듈", { title: text("이름"), text: long("하는 일"), status: text("상태"), project: projectSelect("대표 프로젝트") }),
        }),
      },
      outputs: { kind: "list", label: "실행 단계", add: "단계 추가", title: item => str(item.title), make: () => ({ title: "", text: "" }), item: group("단계", { title: text("이름"), text: text("작은 글") }) },
      caption: long("그림 제목"),
      areasTitle: text("그 밖의 영역 제목"),
      areas: {
        kind: "list",
        label: "그 밖의 영역 (PDF)",
        add: "영역 추가",
        title: item => str(item.title),
        make: () => ({ title: "", text: "", slug: "" }),
        item: group("영역", { title: text("이름"), text: long("설명"), slug: projectSelect("사이트의 프로젝트") }),
      },
    }),
  },
  {
    id: "projects",
    label: "대표 프로젝트",
    path: ["projects"],
    help: "순서가 곧 대표 연구 번호입니다. 프로젝트가 하나 늘면 PDF 가 한 쪽 늘어납니다.",
    field: {
      kind: "list",
      label: "대표 프로젝트",
      add: "대표 프로젝트 추가",
      title: item => str(item.title) || str(item.slug),
      make: () => ({ slug: "", title: "", status: "", summary: "", problem: "", approach: "", figure: emptyFigure(), results: [] }),
      item: project,
    },
  },
  {
    id: "engineering",
    label: "개발과 운영",
    path: ["engineering"],
    field: group("개발과 운영", {
      title: text("머리글"),
      items: {
        kind: "list",
        label: "항목",
        add: "항목 추가",
        title: item => str(item.title),
        make: () => ({ slug: "", title: "", meta: "", text: "", steps: [] }),
        item: group("항목", {
          slug: projectSelect("사이트의 프로젝트"),
          title: text("제목"),
          meta: text("자리와 기간"),
          text: long("설명"),
          steps: { kind: "strings", label: "단계", add: "단계 추가", help: "짧은 낱말로 적습니다. 없으면 비워 둡니다." },
          figure: figure({ optional: true, make: emptyFigure, help: "구조도를 넣으면 포트폴리오 보기에 누르는 그림으로 나옵니다." }),
        }),
      },
    }),
  },
  {
    id: "undergraduate",
    label: "학부 프로젝트와 수상",
    path: ["undergraduate"],
    field: group("학부 프로젝트와 수상", {
      title: text("제목"),
      lead: long("머리 문단"),
      awards: {
        kind: "list",
        label: "수상",
        add: "수상 추가",
        title: item => `${str(item.date)} ${str(item.prize)}`,
        make: () => ({ date: "", prize: "", event: "", title: "", role: "", tech: "" }),
        item: group("수상", { date: text("연월"), prize: text("상"), event: text("대회"), title: text("프로젝트"), role: text("맡은 일"), tech: text("기술") }),
      },
      others: {
        kind: "list",
        label: "그 밖의 프로젝트 (PDF)",
        add: "프로젝트 추가",
        title: item => str(item.title),
        make: () => ({ title: "", text: "", tech: "", slug: "", when: "" }),
        item: group("프로젝트", { title: text("제목"), text: text("설명"), tech: text("기술"), slug: projectSelect("사이트의 프로젝트"), when: text("때") }),
      },
    }),
  },
  {
    id: "records",
    label: "논문과 기록",
    path: ["records"],
    help: "기술 표는 기술 탭에서 고칩니다.",
    field: group("논문과 기록", {
      papers: {
        kind: "list",
        label: "논문 순서",
        add: "논문 추가",
        title: item => `${str(item.kind)} ${str(item.id)}`,
        make: () => ({ id: "", kind: "", project: "" }),
        item: group("논문", {
          id: { kind: "select", label: "이력의 논문", options: context => context.papers },
          kind: text("구분", { help: "예: SCIE 학술지" }),
          project: projectSelect("대표 프로젝트", "없음"),
        }),
      },
      thesis: group("학위논문", { kind: text("구분"), title: long("제목"), status: text("상태"), venue: text("게재 자리"), period: text("연월") }),
      language: text("어학"),
      repos: { kind: "list", label: "공개 저장소 (PDF)", add: "저장소 추가", title: item => str(item.name), make: () => ({ name: "", text: "" }), item: group("저장소", { name: text("이름"), text: text("설명") }) },
    }),
  },
];

/** PDF 와 포트폴리오 보기의 기술 표 (print.json records.skills) */
export const printSkills: Field = {
  kind: "list",
  label: "묶음",
  add: "묶음 추가",
  title: item => `${str(item.label)} (${Array.isArray(item.items) ? item.items.length : 0})`,
  make: () => ({ label: "", items: [] }),
  item: group("묶음", { label: text("묶음 이름"), items: { kind: "strings", label: "기술", add: "기술 추가" } }),
};

/** 사이트 기술 스택의 묶음과 순서 (content/skills.json) */
export const siteSkills: Field = {
  kind: "list",
  label: "묶음",
  add: "묶음 추가",
  title: item => `${str(item.label)} (${Array.isArray(item.items) ? item.items.length : 0})`,
  make: () => ({ label: "", items: [] }),
  item: group("묶음", { label: text("묶음 이름"), items: { kind: "strings", label: "기술", add: "이름 추가", help: "지식 목록에 근거가 있는 이름만 사이트에 나옵니다." } }),
};

/** 홈의 표시 순서 (content/order.json) */
export const order: Field = group("표시 순서", {
  projects: { kind: "strings", label: "프로젝트", add: "slug 추가", help: "프로젝트 글의 slug 를 보이는 순서대로 적습니다. 목록에 없는 글은 끝에 slug 순으로 붙습니다." },
  research: { kind: "strings", label: "연구 관심", add: "slug 추가", help: "연구 관심 글의 slug 를 보이는 순서대로 적습니다." },
});

export const profile: Field = group("프로필", {
  name: text("이름"),
  romanizedName: text("로마자 이름"),
  handle: text("GitHub 계정"),
  status: text("상태"),
  headline: text("한 줄 소개"),
  summaryLead: long("자기소개 첫 문장"),
  summary: { kind: "strings", label: "자기소개 문단", multiline: true, add: "문단 추가" },
  contacts: {
    kind: "list",
    label: "연락처",
    add: "연락처 추가",
    title: item => str(item.label),
    make: () => ({ id: "", type: "external", label: "", href: "" }),
    item: group("연락처", {
      id: text("id"),
      type: {
        kind: "select",
        label: "종류",
        options: () => [
          { value: "email", label: "메일" },
          { value: "github", label: "GitHub" },
          { value: "website", label: "사이트" },
          { value: "external", label: "그 밖의 링크" },
        ],
      },
      label: text("보이는 글"),
      href: text("주소"),
    }),
  },
});

const ENTRY_TYPES = [
  ["publication", "논문"],
  ["work", "경력"],
  ["education", "학력"],
  ["research", "연구 경험"],
  ["award", "수상"],
  ["talk", "발표"],
  ["project", "활동"],
  ["milestone", "기타 이력"],
] as const;

export const education: Field = {
  kind: "list",
  label: "이력",
  add: "이력 추가",
  title: item => `${ENTRY_TYPES.find(([value]) => value === item.type)?.[1] ?? ""} ${str(item.degree)}`,
  make: () => ({ type: "work", degree: "", school: "", period: "", note: "", current: false, status: "draft", highlight: false, bullets: [], links: [], relatedProjects: [], relatedSkills: [] }),
  item: group("이력", {
    type: { kind: "select", label: "종류", options: () => ENTRY_TYPES.map(([value, label]) => ({ value, label })) },
    degree: text("제목", { help: "논문 제목, 직무, 학위" }),
    school: text("자리", { help: "학술지, 회사, 학교" }),
    period: text("기간"),
    note: long("설명"),
    bullets: { kind: "strings", label: "덧붙임 줄", add: "줄 추가" },
    links: { kind: "list", label: "링크", add: "링크 추가", title: item => str(item.label), make: () => ({ label: "", href: "" }), item: group("링크", { label: text("보이는 글"), href: text("주소") }) },
    current: { kind: "bool", label: "진행 중" },
    highlight: { kind: "bool", label: "홈에서 강조" },
    status: {
      kind: "select",
      label: "공개 상태",
      options: () => [
        { value: "published", label: "공개" },
        { value: "draft", label: "초안 (숨김)" },
        { value: "archived", label: "보관 (숨김)" },
      ],
    },
    id: optional("id", { help: "지식 근거와 번역이 이 id 로 이어집니다. 있는 값은 바꾸지 않는 편이 안전합니다." }),
  }),
};
