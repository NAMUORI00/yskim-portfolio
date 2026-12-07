import { describe, expect, it } from "vitest";
import {
  changeProblem,
  isCanonicalJson,
  isContentPath,
  isEditablePath,
  isReferencePath,
  matchEol,
  matchLineEndings,
  readKnowledgeLine,
  replaceKnowledgeLine,
  serializeJson,
} from "./contentFiles";

const crlf = (text: string) => text.replace(/\n/g, "\r\n");

describe("content file paths", () => {
  it("lets the editor write the content files a person maintains", () => {
    for (const path of [
      "content/profile.json",
      "content/print.json",
      "content/i18n/print.en.json",
      "content/i18n/source-revisions.json",
      "content/knowledge/catalog.json",
      "content/projects/aerospace-rag.mdx",
      "content/research/some-topic.mdx",
    ])
      expect(isEditablePath(path), path).toBe(true);
  });

  it("refuses generated files, other folders and paths that climb out of content", () => {
    for (const path of [
      "content/starred.json",
      "content/knowledge/migration-audit.json",
      "package.json",
      "content/../package.json",
      "content/projects/../profile.json",
      "content/projects/../../package.json",
      "content/i18n/...json",
      "content/projects/nested/a.mdx",
      "content/projects/a.md",
      "content/projects/A.mdx",
      "content\\profile.json",
      "/content/profile.json",
      "C:/repo/content/profile.json",
      "content/profile.json/",
      "content/.env",
      "",
    ])
      expect(isEditablePath(path), path).toBe(false);
  });

  it("still shows a generated file, read only", () => {
    expect(isContentPath("content/starred.json")).toBe(true);
    expect(isContentPath("content/notes.txt")).toBe(false);
  });

  it("reads evidence only from the reference files the knowledge rule names", () => {
    for (const path of ["README.md", "docs/editing.md", "client/src/components/capabilities/projectInsights.ts"]) expect(isReferencePath(path), path).toBe(true);
    for (const path of [".env", "docs/../.env", "docs/nested/a.md", "server/index.ts", "client/src/components/capabilities/../../main.ts", "package.json"])
      expect(isReferencePath(path), path).toBe(false);
  });
});

describe("saved text format", () => {
  it("keeps the line endings and the final newline of the file it replaces", () => {
    expect(matchEol("a\r\nb\n", "x\ny\n")).toBe("a\nb\n");
    expect(matchEol("a\nb\n", "x\r\ny\r\n")).toBe("a\r\nb\r\n");
    expect(matchEol("a\r\nb")).toBe("a\nb");

    expect(matchLineEndings("a\nb\n\n\n", "x\n")).toBe("a\nb\n");
    expect(matchLineEndings("a\nb", "x\r\n")).toBe("a\r\nb\r\n");
    // 끝 줄바꿈이 없던 파일은 없는 채로 둡니다.
    expect(matchLineEndings("a\nb\n", "x")).toBe("a\nb");
    // 새 파일은 LF 와 끝 줄바꿈 하나입니다.
    expect(matchLineEndings("a\r\nb")).toBe("a\nb\n");
  });

  it("writes JSON so that an unchanged value produces no diff", () => {
    const value = { name: "값", items: ["a", "b"], nested: { n: 1, empty: [] } };
    const lf = `${JSON.stringify(value, null, 2)}\n`;
    expect(serializeJson(value, lf)).toBe(lf);
    expect(serializeJson(value, crlf(lf))).toBe(crlf(lf));
    expect(serializeJson(value)).toBe(lf);

    expect(isCanonicalJson(lf)).toBe(true);
    expect(isCanonicalJson(crlf(lf))).toBe(true);
    expect(isCanonicalJson('{"name":"값"}\n')).toBe(false);
    expect(isCanonicalJson("{ broken")).toBe(false);
  });
});

describe("mdx knowledge line", () => {
  const knowledge = { claims: [{ node: "docker", mode: "built", quote: "Docker로 배포했습니다." }], relations: [] };
  const mdx = ["---", `knowledge: ${JSON.stringify(knowledge)}`, "slug: sample", "name: 예시", "---", "", "Docker로 배포했습니다.", ""].join("\n");

  it("reads the line and leaves the file untouched when nothing changed", () => {
    expect(readKnowledgeLine(mdx)).toEqual(knowledge);
    expect(replaceKnowledgeLine(mdx, knowledge)).toBe(mdx);
    expect(replaceKnowledgeLine(crlf(mdx), knowledge)).toBe(crlf(mdx));
  });

  it("changes only that line", () => {
    const next = replaceKnowledgeLine(crlf(mdx), { claims: [], relations: [] });
    const before = crlf(mdx).split("\r\n");
    const after = next.split("\r\n");
    expect(after).toHaveLength(before.length);
    expect(after.filter((line, index) => line !== before[index])).toEqual(['knowledge: {"claims":[],"relations":[]}']);
  });

  it("keeps a quote with dollar signs as written", () => {
    const priced = { claims: [{ node: "cost", mode: "built", quote: "비용은 $& 와 $1 로 적었습니다." }], relations: [] };
    expect(readKnowledgeLine(replaceKnowledgeLine(mdx, priced))).toEqual(priced);
  });

  it("adds the line to a file that has none, right after the opening rule", () => {
    const plain = "---\nslug: sample\n---\n\n본문\n";
    const added = '---\nknowledge: {"claims":[],"relations":[]}\nslug: sample\n---\n\n본문\n';
    expect(readKnowledgeLine(plain)).toBeNull();
    expect(replaceKnowledgeLine(plain, { claims: [], relations: [] })).toBe(added);
    expect(replaceKnowledgeLine(crlf(plain), { claims: [], relations: [] })).toBe(crlf(added));
    expect(() => replaceKnowledgeLine("본문만 있는 글\n", {})).toThrow("머리말");
  });
});

describe("change check before saving", () => {
  it("accepts a JSON file and an mdx file with front matter", () => {
    expect(changeProblem({ path: "content/profile.json", text: "{}\n" })).toBeNull();
    expect(changeProblem({ path: "content/projects/sample.mdx", text: "---\r\nslug: sample\r\n---\r\n" })).toBeNull();
  });

  it("says why a change is refused", () => {
    expect(changeProblem(null)).toContain("형식");
    expect(changeProblem("content/profile.json")).toContain("형식");
    expect(changeProblem({ path: "content/profile.json" })).toContain("path 와 text");
    expect(changeProblem({ path: "content/starred.json", text: "[]\n" })).toContain("편집할 수 없는 경로");
    expect(changeProblem({ path: "content/../package.json", text: "{}\n" })).toContain("편집할 수 없는 경로");
    expect(changeProblem({ path: "content/profile.json", text: "{ broken" })).toContain("JSON 형식 오류");
    expect(changeProblem({ path: "content/projects/sample.mdx", text: "본문만 있는 글" })).toContain("머리말");
    expect(changeProblem({ path: "content/profile.json", text: `{"a":"${String.fromCharCode(0)}"}` })).toContain("글이 아닌 내용");
    expect(changeProblem({ path: "content/profile.json", text: `"${"x".repeat(2_000_000)}"` })).toContain("너무 큽니다");
  });
});
