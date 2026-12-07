/*
 * 편집 화면의 초안 검사와 편집 동작을 저장소의 실제 content 파일로 확인합니다.
 * 파일을 쓰지 않고, 편집 화면이 저장 전에 만드는 초안(경로 → 글)만 다룹니다.
 * 줄바꿈은 내려받은 환경에 따라 다르므로(Windows 는 CRLF, 그 밖은 LF) 두 경우를 모두 돌립니다.
 */
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { printSheetCount } from "@/print/printSchema";
import { readContentSnapshot } from "../../../server/contentAdminPlugin";
import { readKnowledgeLine, replaceKnowledgeLine, serializeJson, usesCrlf } from "./contentFiles";
import { changedPaths, checkDraft, knowledgeMessage, mdxPaths, PATHS, translationReport, type Files } from "./draft";
import { newProjectFile, newProjectProblem, projectPath } from "./fileOps";
import { addEvidence, addTech, evidenceChoices, evidenceText, nodeChoices, quoteCandidates, removeTech, techId, techRows, type TechInput } from "./techOps";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const snapshot = readContentSnapshot(ROOT);
const onDisk: Files = Object.fromEntries(snapshot.files.map(file => [file.path, file.text]));
const referenceOnDisk: Files = Object.fromEntries(snapshot.reference.map(file => [file.path, file.text]));

const withEol = (files: Files, eol: string): Files =>
  Object.fromEntries(Object.entries(files).map(([path, text]) => [path, text.replace(/\r\n/g, "\n").replace(/\n/g, eol)]));

const CHECKOUTS: [string, Files, Files][] = [
  ["the files as checked out", onDisk, referenceOnDisk],
  ["LF line endings", withEol(onDisk, "\n"), withEol(referenceOnDisk, "\n")],
  ["CRLF line endings", withEol(onDisk, "\r\n"), withEol(referenceOnDisk, "\r\n")],
];

/** 어떤 content 파일에도 없는 이름 */
const NAME = "Zzz Probe";
const ID = techId(NAME);
const SENTENCE = `${NAME}로 배포 결과를 확인했습니다.`;
const LACKS_KNOWLEDGE = "공개 항목에 지식 근거가 하나도 없습니다";

const slugOf = (path: string) => path.slice(path.lastIndexOf("/") + 1, -".mdx".length);

/** 글 끝에 한 문장을 더합니다 (원본 편집에서 프로젝트 글을 고치는 것과 같습니다). */
function withSentence(files: Files, path: string, sentence: string): Files {
  const eol = usesCrlf(files[path]) ? "\r\n" : "\n";
  return { ...files, [path]: `${files[path]}${eol}${sentence}${eol}` };
}

/** 편집 화면이 다시 쓴 글의 형식 (JSON 은 두 칸 들여쓰기, knowledge 줄은 한 줄 JSON) */
function storedFormat(path: string, text: string): string {
  if (path.endsWith(".json")) return serializeJson(JSON.parse(text), text);
  const knowledge = readKnowledgeLine(text);
  return knowledge === null ? text : replaceKnowledgeLine(text, knowledge);
}

/** 같은 파일이 같은 내용으로 남았는지 봅니다. 달라졌다면 형식만 저장 형식으로 정리된 것이어야 합니다. */
function expectSameContent(actual: Files, expected: Files) {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());
  for (const path of Object.keys(expected)) if (actual[path] !== expected[path]) expect(actual[path], path).toBe(storedFormat(path, expected[path]));
}

describe("messages and names", () => {
  it("puts the knowledge check messages in plain Korean", () => {
    expect(knowledgeMessage("project:sample/docker: stale quote Docker로 배포")).toBe("project:sample, docker: 근거 문장이 원문에 없습니다 (Docker로 배포)");
    expect(knowledgeMessage("Published entry lacks knowledge: sample")).toBe(`sample: ${LACKS_KNOWLEDGE}`);
    expect(knowledgeMessage("project:sample: unknown node zzz")).toBe("project:sample: 지식 목록에 없는 항목 zzz");
    expect(knowledgeMessage("처음 보는 메시지")).toBe("처음 보는 메시지");
  });

  it("makes an id from the name of a technology", () => {
    expect(techId("C++")).toBe("cpp");
    expect(techId("C#")).toBe("csharp");
    expect(techId(" Node.js ")).toBe("node-js");
    expect(techId("scikit-learn")).toBe("scikit-learn");
    expect(techId("한글 이름")).toBe("");
  });

  it("offers the lines of a source that mention the technology, exactly as the source has them", () => {
    const text = ["## 사용 기술", "- FastAPI와 Docker로 배포했습니다.", "> Docker 이미지", "docker compose 로 실행", "관계없는 줄", "- FastAPI와 Docker로 배포했습니다."].join("\n");
    expect(quoteCandidates(text, "Docker")).toEqual(["FastAPI와 Docker로 배포했습니다.", "Docker 이미지", "docker compose 로 실행"]);
    for (const quote of quoteCandidates(text, "docker")) expect(text).toContain(quote);
    expect(quoteCandidates(text, " ")).toEqual([]);
  });
});

describe.each(CHECKOUTS)("content with %s", (_label, original, reference) => {
  const baseline = checkDraft(original, reference);

  /** 근거 출처로 고를 수 있는 첫 공개 프로젝트 */
  function publishedProject(): { source: string; path: string } {
    const choice = evidenceChoices(baseline).find(item => item.value.startsWith("project:"));
    if (!choice) throw new Error("공개 프로젝트가 없습니다");
    return { source: choice.value, path: projectPath(choice.value.slice("project:".length)) };
  }

  function techInput(evidence: TechInput["evidence"], overrides: Partial<TechInput> = {}): TechInput {
    const domain = techRows(baseline)[0].domain;
    return { name: NAME, id: ID, domain, whatKo: "배포 결과를 확인하는 도구", whatEn: "A tool that checks a deployment", group: 0, evidence, printGroup: 0, ...overrides };
  }

  describe("draft check", () => {
    it("passes the content", () => {
      expect(baseline.errors).toEqual([]);
      expect(baseline.notes).toEqual([]);
      expect(baseline.content).not.toBeNull();
      expect(baseline.print).not.toBeNull();
      expect(changedPaths(original, { ...original })).toEqual([]);
    });

    it("stops at a file that is missing, is not valid JSON or has the wrong shape", () => {
      expect(checkDraft({ ...original, [PATHS.skills]: "{ broken" }, reference).errors.join("\n")).toContain(`${PATHS.skills}: JSON 형식 오류`);
      expect(checkDraft({ ...original, [PATHS.order]: '{"projects":[]}\n' }, reference).errors.join("\n")).toContain(`${PATHS.order} research`);
      const { [PATHS.catalog]: _catalog, ...withoutCatalog } = original;
      expect(checkDraft(withoutCatalog, reference).errors).toContain(`${PATHS.catalog}: 파일이 없습니다`);
    });

    it("tells when a change moves the page count of the PDF portfolio", () => {
      const print = JSON.parse(original[PATHS.print]) as { projects: unknown[] };
      const sheets = printSheetCount(baseline.print!);
      print.projects.pop();
      const fewer = { ...original, [PATHS.print]: serializeJson(print, original[PATHS.print]) };
      expect(checkDraft(fewer, reference, original).notes.join("\n")).toContain(`${sheets}쪽에서 ${sheets - 1}쪽으로`);
      // 쪽수가 그대로면 알리지 않고, 저장된 글을 주지 않으면 비교하지 않습니다.
      expect(checkDraft(original, reference, original).notes).toEqual([]);
      expect(checkDraft(fewer, reference).notes).toEqual([]);
    });

    it("reports a project whose slug does not match its file name", () => {
      const { path } = publishedProject();
      const renamed = { ...original, [path]: original[path].replace(`slug: ${slugOf(path)}`, "slug: another-name") };
      expect(checkDraft(renamed, reference).errors.join("\n")).toContain(`${path}: slug 가 파일 이름과 다릅니다`);
    });
  });

  describe("adding and removing a technology", () => {
    it("lists only published projects, research and records as evidence sources", () => {
      const content = baseline.content!;
      const published = new Set([
        ...content.projects.filter(item => item.status === "published").map(item => `project:${item.slug}`),
        ...content.research.filter(item => item.status === "published").map(item => `research:${item.slug}`),
        ...content.education.filter(item => item.id && item.status === "published").map(item => item.id as string),
      ]);
      const choices = evidenceChoices(baseline).map(item => item.value);
      expect(choices.length).toBeGreaterThan(0);
      expect(new Set(choices).size).toBe(choices.length);
      for (const value of choices) expect(published.has(value), value).toBe(true);
    });

    it("adds a technology with a sentence of a project as evidence, and shows it in the stack", () => {
      const { source, path } = publishedProject();
      const written = withSentence(original, path, SENTENCE);
      const [quote] = quoteCandidates(evidenceText(source, checkDraft(written, reference), written, reference), NAME);
      expect(quote).toBe(SENTENCE);

      const draft = addTech(written, techInput({ source, quote, mode: "built" }));
      const check = checkDraft(draft, reference);
      expect(check.errors).toEqual([]);
      expect(techRows(check).find(row => row.id === ID)).toMatchObject({ name: NAME, claims: 1, sources: [source], listedOnly: false });
      expect(check.content!.skills.flatMap(group => group.items)).toContain(NAME);
      expect(check.print!.records.skills[0].items).toContain(NAME);
      expect(changedPaths(original, draft)).toEqual([PATHS.catalog, PATHS.print, path, PATHS.skills].sort());
      // 넘겨받은 초안은 그대로입니다.
      expect(changedPaths(original, written)).toEqual([path]);
      // 줄바꿈 종류는 파일마다 그대로입니다.
      for (const changed of changedPaths(original, draft)) expect(usesCrlf(draft[changed]), changed).toBe(usesCrlf(original[changed]));
    });

    it("refuses a sentence the source does not contain", () => {
      const { source } = publishedProject();
      const draft = addTech(original, techInput({ source, quote: "원문에 없는 문장입니다.", mode: "built" }, { printGroup: -1 }));
      expect(checkDraft(draft, reference).errors.join("\n")).toContain("근거 문장이 원문에 없습니다");
    });

    it("refuses a second technology with an id that is already taken", () => {
      const existing = techRows(baseline)[0];
      const { source } = publishedProject();
      const draft = addTech(original, techInput({ source, quote: "원문에 없는 문장입니다.", mode: "built" }, { name: existing.name, id: existing.id, printGroup: -1 }));
      expect(checkDraft(draft, reference).errors).toContain("지식 목록에 같은 id 가 두 번 있습니다");
    });

    it("lists a technology without a sentence of its own", () => {
      const draft = addTech(original, techInput("listed", { printGroup: -1 }));
      const check = checkDraft(draft, reference);
      expect(check.errors).toEqual([]);
      expect(techRows(check).find(row => row.id === ID)).toMatchObject({ claims: 1, sources: ["stack:skills"], listedOnly: true });
      const supplemental = JSON.parse(draft[PATHS.supplemental]) as Record<string, { claims: unknown[] }>;
      expect(supplemental["stack:skills"].claims.at(-1)).toEqual({ node: ID, mode: "listed", quote: JSON.stringify(NAME) });
      expect(changedPaths(original, draft)).toEqual([PATHS.catalog, PATHS.supplemental, PATHS.skills].sort());
    });

    it("removes the technology again without leaving a trace", () => {
      const { source, path } = publishedProject();
      const written = withSentence(original, path, SENTENCE);
      const added = addTech(written, techInput({ source, quote: SENTENCE, mode: "built" }));
      expectSameContent(removeTech(added, ID, true), written);

      const listed = addTech(original, techInput("listed", { printGroup: 0 }));
      expectSameContent(removeTech(listed, ID, true), original);
      // PDF 기술 표는 함께 지우기를 고른 경우에만 고칩니다.
      const kept = removeTech(listed, ID);
      expect(kept[PATHS.print]).toBe(listed[PATHS.print]);
      expect((JSON.parse(kept[PATHS.print]) as { records: { skills: { items: string[] }[] } }).records.skills[0].items).toContain(NAME);
      expect(() => removeTech(original, ID)).toThrow("지식 목록에 없는 항목");
    });

    it("removes any technology on the site without leaving a dangling reference", () => {
      const rows = techRows(baseline);
      expect(rows.length).toBeGreaterThan(10);
      for (const row of rows) {
        const check = checkDraft(removeTech(original, row.id, true), reference);
        // 그 기술만 근거로 달았던 공개 글은 근거를 새로 달아야 하므로 그 알림만 남을 수 있습니다.
        expect(check.errors.filter(error => !error.includes(LACKS_KNOWLEDGE)), row.id).toEqual([]);
        expect(techRows(check).some(item => item.id === row.id)).toBe(false);
      }
    });

    it("adds a sentence of another project as evidence for a technology that already exists", () => {
      const { source, path } = publishedProject();
      const tech = techRows(baseline).find(row => !row.sources.includes(source))!;
      const sentence = `${tech.name}로 다시 만들었습니다.`;
      const written = withSentence(original, path, sentence);

      const draft = addEvidence(written, { node: tech.id, source, quote: sentence, mode: "built" });
      const check = checkDraft(draft, reference);
      expect(check.errors).toEqual([]);
      const row = techRows(check).find(item => item.id === tech.id)!;
      expect(row.claims).toBe(tech.claims + 1);
      expect(row.sources).toContain(source);
      expect(changedPaths(written, draft)).toEqual([path]);

      expect(() => addEvidence(draft, { node: tech.id, source, quote: sentence, mode: "built" })).toThrow("이미 있습니다");
      expect(() => addEvidence(written, { node: "no-such-node", source, quote: sentence, mode: "built" })).toThrow("지식 목록에 없는 항목");
      expect(() => addEvidence(written, { node: tech.id, source: "project:no-such-project", quote: sentence, mode: "built" })).toThrow("없는 출처");
    });

    it("offers every knowledge item for evidence, technologies first", () => {
      const choices = nodeChoices(baseline);
      expect(new Set(choices.map(item => item.id)).size).toBe(choices.length);
      const firstOther = choices.findIndex(item => item.kind !== "기술");
      expect(firstOther).toBeGreaterThan(0);
      expect(choices.slice(firstOther).every(item => item.kind !== "기술")).toBe(true);
    });
  });

  describe("new project file", () => {
    const fresh = { slug: "zzz-sample-project", name: "예시 프로젝트", period: "2026.12", desc: "편집 화면에서 만든 초안입니다." };
    const path = projectPath(fresh.slug);

    it("says why a project cannot be created", () => {
      expect(newProjectProblem(original, fresh)).toBeNull();
      expect(newProjectProblem(original, { ...fresh, slug: "Bad Slug" })).toContain("slug");
      expect(newProjectProblem(original, { ...fresh, slug: slugOf(mdxPaths(original, "projects")[0]) })).toContain("이미 있습니다");
      expect(newProjectProblem(original, { ...fresh, name: " " })).toContain("필요합니다");
      expect(newProjectProblem(original, { ...fresh, desc: "두 줄\n설명" })).toContain("한 줄");
      expect(() => newProjectFile(original, { ...fresh, slug: "" })).toThrow("slug");
    });

    it("creates a draft that stays off the site, in the line endings of the other project files", () => {
      const draft = newProjectFile(original, fresh);
      expect(changedPaths(original, draft)).toEqual([PATHS.order, path].sort());
      expect(usesCrlf(draft[path])).toBe(usesCrlf(original[mdxPaths(original, "projects")[0]]));
      expect((JSON.parse(draft[PATHS.order]) as { projects: string[] }).projects.at(-1)).toBe(fresh.slug);

      const check = checkDraft(draft, reference);
      expect(check.errors).toEqual([]);
      expect(check.content!.projects.find(project => project.slug === fresh.slug)).toMatchObject({ name: fresh.name, status: "draft", desc: fresh.desc });
      expect(evidenceChoices(check).some(item => item.value === `project:${fresh.slug}`)).toBe(false);
      expect(check.content!.skills).toEqual(baseline.content!.skills);
    });

    it("asks for evidence before the new project can be published", () => {
      const draft = newProjectFile(original, fresh);
      const published = { ...draft, [path]: draft[path].replace("status: draft", "status: published") };
      expect(checkDraft(published, reference).errors).toEqual([`${fresh.slug}: ${LACKS_KNOWLEDGE}`]);

      const tech = techRows(baseline)[0];
      const sentence = `${tech.name}로 만들었습니다.`;
      const written = withSentence(published, path, sentence);
      const check = checkDraft(addEvidence(written, { node: tech.id, source: `project:${fresh.slug}`, quote: sentence, mode: "built" }), reference);
      expect(check.errors).toEqual([]);
      expect(techRows(check).find(row => row.id === tech.id)!.sources).toContain(`project:${fresh.slug}`);
    });
  });

  describe("translation report", () => {
    it("lists a changed Korean sentence as missing from the English dictionary, without blocking the save", () => {
      const print = JSON.parse(original[PATHS.print]) as { cover: { role: string } };
      const before = print.cover.role;
      const after = `${before} 그리고 운영`;
      print.cover.role = after;
      const draft = { ...original, [PATHS.print]: serializeJson(print, original[PATHS.print]) };
      const check = checkDraft(draft, reference);
      expect(check.errors).toEqual([]);
      expect(translationReport(baseline, original).missing).not.toContain(after);
      expect(translationReport(check, draft).missing).toContain(after);
    });

    it("lists an entry whose Korean source changed after its English was written", () => {
      const english = JSON.parse(original[PATHS.english]) as { projects?: Record<string, unknown> };
      const stale = new Set(translationReport(baseline, original).stale.map(item => item.key));
      const choice = evidenceChoices(baseline).find(item => item.value.startsWith("project:") && english.projects?.[item.value.slice("project:".length)] && !stale.has(item.value));
      if (!choice) return; // 영어가 원문과 맞는 프로젝트가 하나도 없으면 볼 것이 없습니다.
      const edited = withSentence(original, projectPath(choice.value.slice("project:".length)), "원문에 한 문장을 더했습니다.");
      const check = checkDraft(edited, reference);
      expect(check.errors).toEqual([]);
      expect(translationReport(check, edited).stale.map(item => item.key)).toContain(choice.value);
    });
  });
});
