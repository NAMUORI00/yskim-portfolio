import { describe, expect, it } from "vitest";
import printData from "@content/print.json";
import { portfolioContent } from "@/content";
import { sheets } from "./printModel";
import { checkPrint, printSchema, printSheetCount } from "./printSchema";

describe("print.json schema", () => {
  it("accepts the current file and counts the sheets the print edition lays out", () => {
    expect(checkPrint(printData, portfolioContent)).toEqual([]);
    expect(printSheetCount(printSchema.parse(printData))).toBe(sheets().length);
  });

  it("gives every diagram box of the portfolio view a step note", () => {
    const print = printSchema.parse(printData);
    const figures = [...print.projects.map(project => project.figure), ...print.engineering.items.flatMap(item => (item.figure ? [item.figure] : []))];
    expect(figures.length).toBeGreaterThan(print.projects.length);
    for (const figure of figures) {
      for (const row of figure.rows) for (const node of row.nodes) expect(node.note, node.title).toBeTruthy();
      for (const outcome of figure.outcomes ?? []) expect(outcome.note, outcome.title).toBeTruthy();
    }
  });

  it("rejects unknown keys, missing projects, broken references and wording the print edition avoids", () => {
    const withKey = { ...structuredClone(printData), extra: true };
    expect(checkPrint(withKey, portfolioContent)[0]).toContain("print.json");

    const missing = structuredClone(printData);
    missing.projects[0].slug = "no-such-project";
    expect(checkPrint(missing, portfolioContent).join("\n")).toContain("사이트에 없는 프로젝트 no-such-project");

    const paper = structuredClone(printData);
    paper.records.papers[0].id = "paper:none";
    expect(checkPrint(paper, portfolioContent).join("\n")).toContain("공개된 논문 기록에 없는 id paper:none");

    const fallback = structuredClone(printData);
    fallback.projects[0].figure.fallback!.node = 9;
    expect(checkPrint(fallback, portfolioContent).join("\n")).toContain("없는 상자 번호 9");

    const wording = structuredClone(printData);
    wording.cover.role = "연구 · 개발";
    expect(checkPrint(wording, portfolioContent).join("\n")).toContain("cover.role: 인쇄본에 쓰지 않는 표현");

    const omitted = structuredClone(printData);
    omitted.about.omitSentences.push("사이트에 없는 문장입니다.");
    expect(checkPrint(omitted, portfolioContent).join("\n")).toContain("사이트 자기소개에 없는 문장");
  });
});
