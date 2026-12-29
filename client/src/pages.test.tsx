// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { getContent } from "./site/content";

const ko = getContent("ko");
let root: Root;
let host: HTMLElement;

/** 주소를 열고 기다립니다. 바뀐 화면은 act 가 끝날 때 그려지므로 짧게 나눠 확인합니다. */
async function open(path: string, ready: string) {
  window.history.replaceState(null, "", path);
  await act(async () => root.render(<App />));
  for (let tries = 0; !host.querySelector(ready) && tries < 150; tries += 1) await act(() => new Promise<void>(done => setTimeout(done, 20)));
  expect(host.querySelector(ready)).not.toBeNull();
}

const texts = (selector: string) => [...host.querySelectorAll(selector)].map(node => node.textContent?.trim());

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", () => {});
  window.matchMedia = ((media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} })) as never;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("처음 화면", () => {
  const order = ["성과", "기술 스택", "경력", "프로젝트", "논문, 특허", "연구과제", "학력, 어학", "수상", "기타 프로젝트"];

  it("채용 담당자가 먼저 찾는 차례로 메뉴와 본문을 놓는다", async () => {
    await open("/", ".highlights");
    expect(texts(".side-nav > ul > li > a")).toEqual(order);
    expect(texts("main .section-title")).toEqual(order);
  });

  it("메뉴와 성과의 링크가 화면 안의 자리를 가리킨다", async () => {
    await open("/", ".highlights");
    const targets = [...host.querySelectorAll('.side-nav a[href^="/#"], .highlights a[href^="#"]')].map(link => link.getAttribute("href")!.split("#")[1]);
    expect(targets.length).toBeGreaterThan(order.length);
    expect(targets.filter(id => !document.getElementById(id))).toEqual([]);
  });

  it("영어로도 같은 구성을 보여 준다", async () => {
    await open("/?lang=en", ".highlights");
    expect(document.documentElement.lang).toBe("en");
    expect(texts("main .section-title")).toHaveLength(order.length);
    expect(host.textContent).not.toMatch(/성과|경력|기술 스택/);
  });
});

describe("프로젝트", () => {
  it.each(ko.projects.map(project => [project.slug, project.name]))("%s 화면이 열린다", async (slug, name) => {
    await open(`/projects/${slug}`, "main h1");
    expect(texts("main h1")).toEqual([name]);
    expect(document.title).toContain(name);
  });

});

it("없는 주소는 없다고 알린다", async () => {
  await open("/none", ".not-found");
  expect(texts("main h1")).toEqual(["페이지를 찾을 수 없습니다"]);
});

describe("예전 주소", () => {
  it.each(["/portfolio", "/insights", "/research/rag", "/design/a", "/projects/old"])("%s 는 처음 화면으로 보낸다", async path => {
    await open(path, ".highlights");
    expect(window.location.pathname).toBe("/");
  });

  it("/cv 는 인쇄본으로 보낸다", async () => {
    await open("/cv", ".sheet");
    expect(window.location.pathname).toBe("/print");
  });
});

describe("인쇄본", () => {
  it("첫 쪽의 차례에 적은 쪽에 프로젝트가 있다", async () => {
    await open("/print", ".sheet");
    const sheets = [...host.querySelectorAll(".sheet")];
    const index = [...host.querySelectorAll<HTMLAnchorElement>(".index a")].map(link => [link.getAttribute("href")!.slice(1), Number.parseInt(link.querySelector("b")!.textContent!, 10)] as const);
    expect(index.map(([slug]) => slug)).toEqual(ko.projects.map(project => project.slug));
    for (const [slug, page] of index) expect(sheets[page - 1].querySelector(`#${slug}`)).not.toBeNull();
    expect(texts(".sheet footer span:last-child").at(-1)).toBe(`${sheets.length} / ${sheets.length}`);
  });

  it("블라인드 판에는 이름, 연락처, 학교, 지역, 개인 주소가 없다", async () => {
    await open("/print?blind=1", ".sheet");
    const personal = /김유석|kim ?yuseok|namuori|안동|제주|[\w.]+@[\w-]+\.\w|github\.com|github\.io/i;
    expect(host.textContent).not.toMatch(personal);
    expect(document.title).not.toMatch(personal);
    const links = [...host.querySelectorAll("a")].map(link => link.getAttribute("href")!);
    expect(links.filter(href => !href.startsWith("#") && !href.startsWith("https://doi.org/"))).toEqual([]);
  });
});
