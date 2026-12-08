// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { portfolioContent } from "@/content";
import PrintPortfolio from "./PrintPortfolio";
import { BLIND_NOTICE, blindText } from "./blind";
import { PRINT_HANDOFF_KEY, isBlindRequest, print, printItems, projectBySlug, repoUrl, sheets, writeHandoff } from "./printModel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function mount() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root!.render(<PrintPortfolio />));
  return container;
}

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = root = null;
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

/** 블라인드 판에 남으면 안 되는 개인 정보 */
const PERSONAL = ["김유석", "YUSEOK", "namuori", "NAMUORI00", "제주", "안동", "010", "github.com/NAMUORI00"];

function expectBlind(page: HTMLElement) {
  const text = page.textContent ?? "";
  for (const word of PERSONAL) expect(text.toLowerCase(), word).not.toContain(word.toLowerCase());
  // 연구 지표 이름(nDCG@10)을 빼면 이메일에 쓰는 @도 없어야 합니다.
  expect(text.replace(/nDCG@10/g, "")).not.toContain("@");
  // 속성(링크, 그림 설명)에도 남지 않습니다.
  for (const word of ["김유석", "namuori", "NAMUORI00"]) expect(page.innerHTML.toLowerCase(), word).not.toContain(word.toLowerCase());
  // QR 코드와 사진은 그리지 않습니다.
  expect(page.querySelectorAll("img")).toHaveLength(0);
  expect(page.querySelector(".pp-roman, .pp-contacts, .pp-qrs, .pp-repos")).toBeNull();
  expect(page.querySelector(".pp-name")?.textContent).toBe("포트폴리오");
}

describe("print portfolio", () => {
  it("only references projects and research modules that exist on the site", () => {
    const slugs = new Set(portfolioContent.projects.map(project => project.slug));
    for (const project of print.projects) expect(slugs.has(project.slug)).toBe(true);
    for (const lane of print.research.lanes) expect(slugs.has(lane.module.project)).toBe(true);
    for (const item of print.engineering.items) expect(slugs.has(item.slug)).toBe(true);
  });

  it("renders the default edition as ten A4 sheets", () => {
    expect(sheets()).toHaveLength(10);
    const page = mount();
    expect(page.querySelectorAll(".pp-sheet")).toHaveLength(10);
    expect(page.textContent).toContain("02 / 10");
    expect(page.querySelector("#pp-cover .pp-foot")).toBeNull();
  });

  it("follows the project order handed over from the submission editor", () => {
    const items = printItems(["mv-evirag", "music-splitter-web"]);
    expect(items.map(item => item.kind)).toEqual(["curated", "generic"]);
    writeHandoff({ projects: ["mv-evirag", "music-splitter-web"], introduction: "편집기에서 고친 소개입니다." });
    expect(sessionStorage.getItem(PRINT_HANDOFF_KEY)).toContain("music-splitter-web");
    const page = mount();
    const titles = Array.from(page.querySelectorAll(".pp-sheet")).map(sheet => sheet.getAttribute("aria-label"));
    expect(titles).toHaveLength(8);
    expect(page.textContent).toContain("편집기에서 고친 소개입니다.");
    // 프로젝트 쪽으로 나온 음원 분리 웹은 개발 경험 쪽에서 다시 나오지 않습니다.
    const engineering = page.querySelector("#pp-engineering")!;
    expect(engineering.textContent).not.toContain("AI 음원 분리 웹 서비스");
  });

  it("leaves out repositories the site keeps private and the sentences omitted for print", () => {
    const text = mount().textContent ?? "";
    for (const project of print.projects.filter(project => projectBySlug(project.slug)?.private)) {
      expect(repoUrl(project)).toBe("");
    }
    expect(text).not.toContain("smartfarm-state-revalidation");
    expect(document.querySelector("#pp-project-3 .pp-meta")?.textContent).toContain("비공개");
    // 뺄 문장은 사이트 자기소개에 실제로 있어야 하고, 인쇄본에는 나오지 않습니다.
    for (const sentence of print.about.omitSentences) {
      expect(portfolioContent.profile.summary.join(" ")).toContain(sentence);
      expect(text).not.toContain(sentence);
    }
  });

  it("keeps the print copy free of middle dots and solo-work wording", () => {
    const text = mount().textContent ?? "";
    expect(text).not.toMatch(/·/);
    expect(text).not.toMatch(/단독|혼자/);
  });

  it("keeps the normal edition with name, contacts, site address and QR codes", () => {
    const page = mount();
    const text = page.textContent ?? "";
    expect(text).toContain(portfolioContent.profile.name);
    expect(text).toContain("namuori.net");
    expect(text).toContain("github.com/NAMUORI00");
    expect(text).not.toContain(BLIND_NOTICE);
    expect(page.querySelectorAll("img")).toHaveLength(3);
  });

  it("opens the blind edition from /print?blind=1 with no personal information, still ten sheets", () => {
    window.history.replaceState(null, "", "/print?blind=1");
    const page = mount();
    expect(page.querySelectorAll(".pp-sheet")).toHaveLength(10);
    expectBlind(page);
    expect(page.querySelector("#pp-cover")!.textContent).toContain(BLIND_NOTICE);
    expect(page.querySelector(".pp-run")!.textContent).toContain("포트폴리오");
    expect(document.title).toBe("포트폴리오");
    // 남길 것: 학술지와 논문 제목, DOI 번호, 연구 수치, 회사 이름, 수상 등급
    const text = page.textContent ?? "";
    for (const kept of ["IEEE Access", "Role-Separated Selective Response", "10.1109/ACCESS.2026.3752095", "10.14801/jkiit.2026.24.6.99", "0.72", "카카오", "틸론소프트", "최우수상", "장려상", "교육부 RISE 지역산업 AX", "2021 스마트 빅데이터 해커톤(지역 관광공사 주관)", "대학원"]) {
      expect(text, kept).toContain(kept);
    }
  });

  it("uses the blind choice handed over from the submission editor, including the edited introduction", () => {
    writeHandoff({ projects: portfolioContent.projects.filter(project => project.status === "published").map(project => project.slug), introduction: "김유석입니다. 제주에서 연구했습니다. namuori00@namuori.net", blind: true });
    const page = mount();
    expectBlind(page);
    expect(page.textContent).toContain("지원자입니다.");
  });

  it("reads the mode from the address first, then from the editor handoff", () => {
    expect(isBlindRequest("?blind=1", null)).toBe(true);
    expect(isBlindRequest("", { projects: [], introduction: "", blind: true })).toBe(true);
    expect(isBlindRequest("?blind=0", { projects: [], introduction: "", blind: true })).toBe(false);
    expect(isBlindRequest("", null)).toBe(false);
  });

  it("turns school and regional names into general wording", () => {
    expect(blindText("제주대학교 일반대학원 컴퓨터공학 석사과정")).toBe("대학원 컴퓨터공학 석사과정");
    expect(blindText("제주대학교 컴퓨터공학과 머신러닝연구실")).toBe("컴퓨터공학과 머신러닝연구실");
    expect(blindText("2023년 제3회 안동대, 제주대 연계 캡스톤 최우수상")).toBe("2023년 제3회 대학 연계 캡스톤 최우수상");
    expect(blindText("제주관광공사 2021 스마트 빅데이터 해커톤 장려상")).toBe("2021 스마트 빅데이터 해커톤(지역 관광공사 주관) 장려상");
    expect(blindText("웹사이트 https://namuori.net 와 github.com/NAMUORI00/gpu-server-portal")).toBe("웹사이트 와");
  });
});
