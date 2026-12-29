/* 콘텐츠의 각 묶음을 어떤 칸으로 고치는지 적은 표. 칸을 그리는 일은 forms.tsx 가 합니다. */
import { TECH } from "@/site/tech";
import { HIGHLIGHT_SECTIONS } from "./checks";
import { group, long, optional, text, type Choice, type Field } from "./forms";

const choices = (values: Record<string, string>): Choice[] => Object.entries(values).map(([value, label]) => ({ value, label }));

const tech = (label = "기술"): Field => ({
  kind: "picks",
  label,
  options: Object.entries(TECH).map(([value, item]) => ({ value, label: item.name })),
});

const titled = (label: string): Field => ({
  kind: "list",
  label,
  item: group(label, { title: text("제목"), text: long("설명") }),
  make: () => ({ title: "", text: "" }),
  title: item => String(item.title ?? ""),
});

const lines = (label: string, help?: string): Field => ({ kind: "strings", label, help, add: "줄 추가", multiline: true });

const projectSelect: Field = { kind: "select", label: "프로젝트", options: context => context.projects };

export const SECTIONS: { id: string; label: string; field: Field }[] = [
  {
    id: "profile",
    label: "이름과 소개",
    field: group("이름과 소개", {
      name: text("이름"),
      role: text("직무"),
      degree: text("학위"),
      status: text("현재 상태"),
      avatar: text("사진 주소"),
      field: text("분야"),
      intro: lines("소개 문장"),
      contacts: {
        kind: "list",
        label: "연락처",
        item: group("연락처", {
          type: { kind: "select", label: "종류", options: () => choices({ email: "이메일", github: "GitHub", blog: "블로그" }) },
          label: text("표시할 글"),
          href: text("주소"),
        }),
        make: () => ({ type: "email", label: "", href: "" }),
        title: item => String(item.label ?? ""),
      },
    }),
  },
  {
    id: "highlights",
    label: "성과",
    field: {
      kind: "list",
      label: "성과",
      help: "논문, 특허, 과제처럼 건수로 말하는 성과를 둡니다. 연구 수치는 각 프로젝트의 결과에 적습니다.",
      item: group("성과", {
        icon: {
          kind: "select",
          label: "그림",
          options: () => choices({ paper: "논문", patent: "특허", grant: "과제", server: "서버", work: "경력", award: "수상" }),
        },
        value: text("건수"),
        label: text("이름"),
        note: text("설명"),
        more: text("한 일", { help: "주제, 맡은 일, 장비 가격처럼 채용 담당자가 이어서 궁금해할 내용" }),
        to: text("이동할 곳", { help: `프로젝트 주소 이름 또는 ${HIGHLIGHT_SECTIONS.join(", ")}` }),
      }),
      make: () => ({ icon: "paper", value: "", label: "", note: "", more: "", to: "papers" }),
      title: item => `${item.value ?? ""} ${item.label ?? ""}`.trim(),
    },
  },
  {
    id: "skills",
    label: "기술 스택",
    field: {
      kind: "list",
      label: "분야",
      item: group("분야", {
        icon: {
          kind: "select",
          label: "그림",
          options: () => choices({ search: "문서 검색", agent: "에이전트", model: "모델", server: "서버", web: "웹" }),
        },
        label: text("이름"),
        items: tech(),
      }),
      make: () => ({ icon: "search", label: "", items: [] }),
      title: item => String(item.label ?? ""),
    },
  },
  {
    id: "careers",
    label: "경력",
    field: {
      kind: "list",
      label: "경력",
      item: group("경력", { period: text("기간"), org: text("소속"), role: text("직무"), items: lines("한 일") }),
      make: () => ({ period: "", org: "", role: "", items: [""] }),
      title: item => `${item.period ?? ""} ${item.org ?? ""}`.trim(),
    },
  },
  {
    id: "projects",
    label: "프로젝트",
    field: {
      kind: "list",
      label: "프로젝트",
      help: "위에서부터 차례로 나옵니다. 그래프와 표는 원본 탭에서 고칩니다.",
      item: group("프로젝트", {
        slug: text("주소 이름", { help: "영문 소문자, 숫자, 붙임표" }),
        name: text("이름"),
        summary: text("한 줄 설명"),
        kind: text("구분"),
        period: text("기간"),
        role: text("역할"),
        problem: lines("문제"),
        solution: lines("해결"),
        scale: {
          kind: "list",
          label: "규모",
          optional: true,
          help: "운영한 장비와 이용 규모. 없으면 비워 둡니다.",
          item: group("규모", { name: text("이름"), text: text("내용") }),
          make: () => ({ name: "", text: "" }),
          title: item => String(item.name ?? ""),
        },
        system: {
          kind: "list",
          label: "구현",
          item: group("구현", { name: text("이름"), text: text("내용") }),
          make: () => ({ name: "", text: "" }),
          title: item => String(item.name ?? ""),
        },
        result: {
          kind: "list",
          label: "결과",
          help: "비교 막대는 원본 탭에서 고칩니다.",
          item: group("결과", { value: text("결과"), note: text("비교 조건") }),
          make: () => ({ value: "", note: "" }),
          title: item => String(item.value ?? ""),
        },
        stack: tech(),
        links: {
          kind: "list",
          label: "링크",
          item: group("링크", {
            kind: { kind: "select", label: "종류", options: () => choices({ paper: "논문", code: "코드", demo: "데모" }) },
            href: text("주소"),
          }),
          make: () => ({ kind: "code", href: "" }),
          title: item => String(item.href ?? ""),
        },
        figure: {
          kind: "select",
          label: "대표 그림",
          options: () =>
            choices({ vlm: "CCTV 화면 비교", farm: "스마트팜 대시보드", rag: "질문 유형별 비중", revision: "답변 갱신 표", ondevice: "스마트폰 처리 흐름", gpu: "GPU 서버 관리 화면" }),
        },
        detail: group("상세 페이지", {
          problem: long("문제"),
          steps: titled("해결 단계"),
          decisions: titled("기술적 의사결정"),
          conditions: lines("검증 환경"),
        }),
      }),
      make: () => ({
        slug: "",
        name: "",
        summary: "",
        kind: "",
        period: "",
        role: "",
        problem: [""],
        solution: [""],
        system: [{ name: "", text: "" }],
        result: [{ value: "", note: "" }],
        stack: [],
        links: [],
        figure: "rag",
        detail: { problem: "", steps: [{ title: "", text: "" }], decisions: [], conditions: [] },
      }),
      title: item => String(item.name ?? ""),
    },
  },
  {
    id: "papers",
    label: "논문",
    field: {
      kind: "list",
      label: "논문",
      item: group("논문", {
        title: text("제목"),
        venue: text("실린 곳"),
        grade: text("구분"),
        date: text("시기"),
        role: text("역할"),
        doi: optional("DOI"),
        project: projectSelect,
      }),
      make: () => ({ title: "", venue: "", grade: "", date: "", role: "", project: "" }),
      title: item => String(item.title ?? ""),
    },
  },
  {
    id: "patents",
    label: "특허",
    field: {
      kind: "list",
      label: "특허",
      item: group("특허", {
        title: text("이름"),
        status: text("진행 상태", { help: "출원번호가 나오기 전에는 출원 준비 중으로 적습니다" }),
        note: text("설명"),
        project: projectSelect,
      }),
      make: () => ({ title: "", status: "", note: "", project: "" }),
      title: item => String(item.title ?? ""),
    },
  },
  {
    id: "grants",
    label: "연구과제",
    field: {
      kind: "list",
      label: "과제 종류",
      item: group("과제 종류", {
        kind: text("종류"),
        work: text("한 일"),
        items: {
          kind: "list",
          label: "과제",
          item: group("과제", { title: text("이름"), org: text("주관"), period: text("기간") }),
          make: () => ({ title: "", org: "", period: "" }),
          title: item => String(item.title ?? ""),
        },
      }),
      make: () => ({ kind: "", work: "", items: [{ title: "", org: "", period: "" }] }),
      title: item => String(item.kind ?? ""),
    },
  },
  {
    id: "education",
    label: "학력",
    field: {
      kind: "list",
      label: "학력",
      item: group("학력", { period: text("기간"), org: text("학교"), degree: text("전공과 학위"), note: text("학점") }),
      make: () => ({ period: "", org: "", degree: "", note: "" }),
      title: item => `${item.period ?? ""} ${item.org ?? ""}`.trim(),
    },
  },
  {
    id: "languages",
    label: "어학",
    field: {
      kind: "list",
      label: "어학",
      item: group("어학", { date: text("시기"), name: text("시험"), level: text("등급") }),
      make: () => ({ date: "", name: "", level: "" }),
      title: item => `${item.name ?? ""} ${item.level ?? ""}`.trim(),
    },
  },
  {
    id: "awards",
    label: "수상",
    field: {
      kind: "list",
      label: "수상",
      item: group("수상", {
        date: text("시기"),
        prize: text("상"),
        event: text("대회"),
        name: text("작품"),
        summary: text("한 줄 설명"),
        role: text("역할"),
        stack: tech(),
        href: optional("코드 주소"),
      }),
      make: () => ({ date: "", prize: "", event: "", name: "", summary: "", role: "", stack: [] }),
      title: item => `${item.date ?? ""} ${item.name ?? ""}`.trim(),
    },
  },
  {
    id: "others",
    label: "기타 프로젝트",
    field: {
      kind: "list",
      label: "기타 프로젝트",
      item: group("프로젝트", {
        name: text("이름"),
        summary: text("한 줄 설명"),
        period: text("기간"),
        kind: text("구분"),
        stack: tech(),
        href: optional("코드 주소"),
      }),
      make: () => ({ name: "", summary: "", period: "", kind: "", stack: [] }),
      title: item => String(item.name ?? ""),
    },
  },
  {
    id: "site",
    label: "검색과 공유",
    field: group("검색과 공유", {
      title: text("창 제목"),
      description: long("설명", { help: "검색 결과와 링크 미리보기에 나옵니다. client/index.html 도 함께 고칩니다." }),
      url: text("주소"),
    }),
  },
];
