import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkContent } from "./admin/checks";
import type { Portfolio } from "./site/schema";

const koText = readFileSync("content/portfolio.json", "utf8");
const enText = readFileSync("content/i18n/portfolio.en.json", "utf8");
const ko = JSON.parse(koText) as Portfolio;

describe("포트폴리오 콘텐츠", () => {
  it("두 언어의 형식, 링크, 수치가 맞는다", () => {
    expect(checkContent(koText, enText)).toEqual([]);
  });

  it("성과의 건수가 아래 목록과 같다", () => {
    const count = (icon: string) => Number.parseInt(ko.highlights.find(item => item.icon === icon)!.value, 10);
    expect(count("paper")).toBe(ko.papers.filter(paper => paper.role === "제1저자").length);
    expect(count("patent")).toBe(ko.patents.length);
    expect(count("grant")).toBe(ko.grants.flatMap(group => group.items).length);
    expect(count("work")).toBe(ko.careers.filter(career => career.role.includes("인턴")).flatMap(career => career.period.split(", ")).length);
    expect(count("award")).toBe(ko.awards.length);
  });
});
