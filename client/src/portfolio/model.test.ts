import { describe, expect, it } from "vitest";
import printEnglish from "@content/i18n/print.en.json";
import { portfolioContent } from "@/content";
import { blindSource, print } from "@/print/printModel";
import { buildPortfolioView, translateView, untranslatedStrings, type PrintDictionary } from "./model";

const view = buildPortfolioView();
const dictionary = printEnglish as PrintDictionary;

describe("portfolio view model", () => {
  it("shows the featured projects of the print edition, in the same order and wording", () => {
    expect(view.cases.map(item => item.slug)).toEqual(print.projects.map(project => project.slug));
    view.cases.forEach((item, index) => {
      const source = print.projects[index];
      expect(item.title).toBe(source.title);
      expect(item.problem).toBe(source.problem);
      expect(item.approach).toBe(source.approach);
      expect(item.figure).toBe(source.figure);
      expect(item.results).toBe(source.results);
    });
    expect(view.hero.lead).toBe(print.cover.introduction);
    expect(view.hero.facts).toBe(print.cover.facts);
    expect(view.skills).toBe(print.records.skills);
  });

  it("leaves a featured project out of the engineering list and counts only published projects", () => {
    const featured = new Set(view.cases.map(item => item.slug));
    expect(view.engineering.items.length).toBeGreaterThan(0);
    for (const item of view.engineering.items) expect(featured.has(item.slug), item.slug).toBe(false);
    expect(view.projectCount).toBe(portfolioContent.projects.filter(project => project.status === "published").length);
  });

  it("points each paper at its featured project and ends the list with the thesis", () => {
    const papers = view.records.papers;
    expect(papers).toHaveLength(print.records.papers.length + 1);
    expect(papers.at(-1)).toMatchObject({ title: print.records.thesis.title, caseNo: 0 });
    print.records.papers.forEach((item, index) => {
      expect(papers[index].kind).toBe(item.kind);
      // 대표 연구에 없는 프로젝트의 논문은 번호 없이(0) 둡니다.
      expect(papers[index].caseNo, item.id).toBe(view.cases.findIndex(entry => entry.slug === item.project) + 1);
    });
    for (const paper of papers) if (paper.doiHref) expect(paper.doiHref).toBe(`https://doi.org/${paper.doi}`);
  });

  it("gives every lane of the research overview a link target when its project is featured", () => {
    for (const lane of view.overview.lanes) {
      const index = view.cases.findIndex(item => item.slug === lane.module.slug);
      expect(lane.module.caseNo).toBe(index + 1);
    }
  });

  it("drops repository links from the blind source", () => {
    const blind = buildPortfolioView(blindSource());
    for (const item of blind.engineering.items) expect(item.repo, item.slug).toBe("");
    for (const item of blind.cases) expect(item.repo, item.slug).toBe("");
  });
});

describe("English dictionary", () => {
  it("replaces a sentence that has an entry and leaves addresses alone", () => {
    const english = translateView(view, dictionary);
    expect(english.cases.map(item => item.slug)).toEqual(view.cases.map(item => item.slug));
    expect(english.cases.map(item => item.repo)).toEqual(view.cases.map(item => item.repo));
    const translated = view.cases.filter(item => Object.hasOwn(dictionary, item.problem));
    for (const item of translated) expect(english.cases.find(entry => entry.slug === item.slug)!.problem).toBe(dictionary[item.problem]);
  });

  it("falls back to Korean for a sentence that changed after it was translated", () => {
    const changed = { ...view, hero: { ...view.hero, role: `${view.hero.role} (고침)` } };
    expect(translateView(changed, dictionary).hero.role).toBe(`${view.hero.role} (고침)`);
    expect(untranslatedStrings(changed, dictionary)).toContain(`${view.hero.role} (고침)`);
    expect(untranslatedStrings(view, dictionary)).not.toContain(`${view.hero.role} (고침)`);
  });

  it("does not ask for a translation of a slug or a link", () => {
    const odd = { ...view, cases: [{ ...view.cases[0], slug: "한글-이름", repo: "https://example.com/한글", doi: "https://doi.org/한글" }] };
    const missing = untranslatedStrings(odd, {});
    expect(missing).not.toContain("한글-이름");
    expect(missing).not.toContain("https://example.com/한글");
    expect(missing).not.toContain("https://doi.org/한글");
    expect(missing).toContain(view.cases[0].problem);
  });
});
