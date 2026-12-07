// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import printEnglish from "@content/i18n/print.en.json";
import { portfolioContent } from "@/content";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { print } from "@/print/printModel";
import PortfolioView from "./PortfolioView";
import { portfolioCopy } from "./copy";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ko = portfolioCopy("ko");
const en = portfolioCopy("en");
const dictionary = printEnglish as Record<string, string>;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function mount() {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <ThemeProvider defaultTheme="light" switchable>
        <LanguageProvider>
          <PortfolioView />
        </LanguageProvider>
      </ThemeProvider>
    )
  );
  return container;
}

const tool = (page: HTMLElement, label: string) => Array.from(page.querySelectorAll<HTMLButtonElement>(".pv-tools button")).find(button => button.textContent === label)!;

afterEach(() => {
  if (root) act(() => root!.unmount());
  container?.remove();
  container = root = null;
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.classList.remove("dark");
});

describe("portfolio view", () => {
  it("renders every section from the content the print edition uses", () => {
    const page = mount();
    for (const id of ["about", "overview", "cases", "engineering", "records", "skills"]) expect(page.querySelector(`section#${id}`), id).not.toBeNull();
    expect(page.querySelector("h1")?.textContent).toContain(portfolioContent.profile.name);
    expect(page.querySelector(".pv-lead")?.textContent).toBe(print.cover.introduction);
    expect(page.querySelectorAll(".pv-fact")).toHaveLength(print.cover.facts.length);
    expect(page.querySelectorAll(".pv-sys-box.is-mod")).toHaveLength(print.research.lanes.length);

    expect(page.querySelectorAll("article.pv-case")).toHaveLength(print.projects.length);
    for (const project of print.projects) {
      const article = page.querySelector(`#case-${project.slug}`)!;
      expect(article.querySelector("h3")?.textContent).toBe(project.title);
      expect(article.textContent).toContain(project.problem);
      expect(article.textContent).toContain(project.approach);
      expect(article.querySelectorAll(".pv-results tbody tr")).toHaveLength(project.results.length);
      expect(article.querySelector(".pv-figure figcaption")?.textContent).toContain(project.figure.caption);
    }
    expect(page.querySelectorAll(".pv-skills > div")).toHaveLength(print.records.skills.length);
    // 인쇄본과 같은 표기 규칙: 가운뎃점을 쓰지 않습니다.
    expect(page.textContent).not.toContain("·");
  });

  it("starts each diagram on its key step and switches the explanation when a box is pressed", () => {
    const page = mount();
    for (const project of print.projects) {
      const figure = project.figure;
      const steps = [...figure.rows.flatMap(row => row.nodes), ...(figure.outcomes ?? []).map(outcome => ({ title: outcome.title, note: outcome.note, highlight: false }))];
      const flow = page.querySelector(`#case-${project.slug} .pv-flow`)!;
      const boxes = Array.from(flow.querySelectorAll<HTMLButtonElement>("button.pv-node"));
      const pressed = () => boxes.map(box => box.getAttribute("aria-pressed") === "true");
      const explanation = () => flow.querySelector(".pv-explain p")?.textContent;
      expect(boxes).toHaveLength(steps.length);

      const first = Math.max(0, steps.findIndex(step => step.highlight));
      expect(pressed()).toEqual(steps.map((_, index) => index === first));
      expect(explanation()).toBe(steps[first].note);

      const other = first === 0 ? steps.length - 1 : 0;
      act(() => boxes[other].click());
      expect(pressed()).toEqual(steps.map((_, index) => index === other));
      expect(flow.querySelector(".pv-explain-head b")?.textContent).toBe(steps[other].title);
      expect(explanation()).toBe(steps[other].note);
      expect(flow.querySelector(".pv-explain")?.id).toBe(boxes[other].getAttribute("aria-controls"));
    }
  });

  it("leads back to the knowledge map, all projects, the print editions and the submission editor", () => {
    const page = mount();
    const hrefs = Array.from(page.querySelectorAll("a")).map(link => link.getAttribute("href"));
    for (const href of ["/", "/#projects", "/print", "/print?blind=1", "/insights"]) expect(hrefs, href).toContain(href);
    expect(page.querySelector(".pv-aside-link a[href='/#projects']")?.textContent).toBe(ko.allProjects(portfolioContent.projects.filter(project => project.status === "published").length));
    for (const id of ["about", "overview", "cases", "engineering", "records", "skills"]) expect(hrefs, id).toContain(`#${id}`);
  });

  it("opens the design view of a featured project in the existing dialog", async () => {
    const page = mount();
    const project = print.projects[0];
    const button = Array.from(page.querySelectorAll<HTMLButtonElement>(`#case-${project.slug} .pv-links button`)).find(item => item.textContent === ko.design)!;
    await act(async () => {
      button.click();
    });
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain(portfolioContent.projects.find(item => item.slug === project.slug)!.name);
    await act(async () => {
      dialog!.querySelector<HTMLButtonElement>(".cfw-close")!.click();
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("switches labels and translated content to English", () => {
    const page = mount();
    act(() => tool(page, ko.toEnglish).click());
    expect(page.querySelector(".pv-root")?.getAttribute("lang")).toBe("en");
    expect(page.querySelector("#cases-title")?.textContent).toBe(en.nav.cases);
    expect(page.querySelector(".pv-role")?.textContent).toBe(dictionary[print.cover.role] ?? print.cover.role);
    const project = print.projects[0];
    expect(page.querySelector(`#case-${project.slug} .pv-pa p`)?.textContent).toBe(dictionary[project.problem] ?? project.problem);
    // 주소는 그대로입니다.
    expect(page.querySelector(`#case-${project.slug}`)).not.toBeNull();

    act(() => tool(page, en.toKorean).click());
    expect(page.querySelector("#cases-title")?.textContent).toBe(ko.nav.cases);
    expect(page.querySelector(".pv-role")?.textContent).toBe(print.cover.role);
  });

  it("switches between the light and dark colour tokens", () => {
    const page = mount();
    act(() => tool(page, ko.dark).click());
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    act(() => tool(page, ko.light).click());
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("keeps table semantics on the tables that stack on a narrow screen", () => {
    const page = mount();
    const tables = Array.from(page.querySelectorAll("table.pv-stack"));
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      expect(table.getAttribute("role")).toBe("table");
      expect(table.querySelectorAll("tr:not([role='row'])")).toHaveLength(0);
      expect(table.querySelectorAll("th:not([role='columnheader'])")).toHaveLength(0);
      expect(table.querySelectorAll("td:not([role='cell'])")).toHaveLength(0);
    }
  });
});
