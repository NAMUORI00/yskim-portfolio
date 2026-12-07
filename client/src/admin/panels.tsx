/*
 * 편집 화면의 탭: 포트폴리오와 PDF, 프로필과 이력, 번역 점검, 원본 편집.
 */
import { useMemo, useState } from "react";
import { contentRevision } from "@/content/contentRevision";
import { isCanonicalJson, matchEol, serializeJson } from "./contentFiles";
import { PATHS, translationReport } from "./draft";
import { newProjectFile, newProjectProblem, projectPath } from "./fileOps";
import { FieldEditor } from "./forms";
import type { PanelProps } from "./SkillsPanel";
import { education, order, printSections, profile, type Section } from "./specs";

type Item = Record<string, unknown>;

function parsed<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function Broken({ path }: { path: string }) {
  return (
    <p className="ad-bad">
      <code>{path}</code> 의 JSON 형식이 깨져 있습니다. 원본 편집에서 고쳐 주세요.
    </p>
  );
}

function getIn(root: unknown, path: string[]): unknown {
  return path.reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Item)[key] : undefined), root);
}

function setIn(root: Item, path: string[], next: unknown): Item {
  if (path.length === 0) return next as Item;
  const [head, ...rest] = path;
  return { ...root, [head]: rest.length ? setIn((root[head] ?? {}) as Item, rest, next) : next };
}

const documentSection: Section = {
  id: "document",
  label: "문서 정보",
  path: [],
  field: {
    kind: "object",
    label: "문서 정보",
    fields: {
      title: { kind: "text", label: "문서 제목", help: "PDF 머리와 파일 이름에 씁니다." },
      edition: { kind: "text", label: "판", help: "예: 2026년 12월" },
    },
  },
};

const SECTIONS = [...printSections, documentSection];

/** 포트폴리오 보기(/portfolio)와 PDF(/print)가 함께 읽는 content/print.json */
export function PrintPanel({ draft, context, setJson }: PanelProps) {
  const print = useMemo(() => parsed<Item>(draft[PATHS.print]), [draft]);
  const [active, setActive] = useState(SECTIONS[0].id);
  if (!print) return <Broken path={PATHS.print} />;
  const section = SECTIONS.find(item => item.id === active) ?? SECTIONS[0];
  return (
    <div className="ad-split">
      <nav className="ad-subnav" aria-label="포트폴리오 구역">
        {SECTIONS.map(item => (
          <button type="button" key={item.id} aria-current={item.id === section.id} onClick={() => setActive(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="ad-main">
        <h2>{section.label}</h2>
        <p className="ad-lead">
          포트폴리오 보기와 PDF 포트폴리오가 함께 읽는 <code>content/print.json</code> 입니다. {section.help}
        </p>
        <FieldEditor key={section.id} field={section.field} value={getIn(print, section.path)} context={context} bare onChange={next => setJson(PATHS.print, setIn(print, section.path, next))} />
      </div>
    </div>
  );
}

/** 이름, 자기소개, 연락처(content/profile.json), 논문, 경력, 학력 기록(content/education.json), 표시 순서(content/order.json) */
export function ProfilePanel({ draft, context, setJson }: PanelProps) {
  const profileValue = useMemo(() => parsed<Item>(draft[PATHS.profile]), [draft]);
  const educationValue = useMemo(() => parsed<Item[]>(draft[PATHS.education]), [draft]);
  const orderValue = useMemo(() => parsed<Item>(draft[PATHS.order]), [draft]);
  const [active, setActive] = useState<"profile" | "education" | "order">("profile");
  return (
    <div className="ad-split">
      <nav className="ad-subnav" aria-label="프로필과 이력">
        <button type="button" aria-current={active === "profile"} onClick={() => setActive("profile")}>
          프로필
        </button>
        <button type="button" aria-current={active === "education"} onClick={() => setActive("education")}>
          논문, 경력, 학력
        </button>
        <button type="button" aria-current={active === "order"} onClick={() => setActive("order")}>
          표시 순서
        </button>
      </nav>
      <div className="ad-main">
        {active === "profile" ? (
          <>
            <h2>프로필</h2>
            <p className="ad-lead">
              홈, 포트폴리오 보기, PDF 가 함께 읽는 <code>content/profile.json</code> 입니다. 한국어를 고치면 영어는 번역 점검 탭에서 확인합니다.
            </p>
            {profileValue ? <FieldEditor field={profile} value={profileValue} context={context} bare onChange={next => setJson(PATHS.profile, next)} /> : <Broken path={PATHS.profile} />}
          </>
        ) : active === "education" ? (
          <>
            <h2>논문, 경력, 학력</h2>
            <p className="ad-lead">
              <code>content/education.json</code> 입니다. 글을 고치면 그 글을 근거로 쓴 지식 문장이 어긋날 수 있고, 그때는 오른쪽 검사 결과에 나옵니다.
            </p>
            {educationValue ? <FieldEditor field={education} value={educationValue} context={context} onChange={next => setJson(PATHS.education, next)} /> : <Broken path={PATHS.education} />}
          </>
        ) : (
          <>
            <h2>표시 순서</h2>
            <p className="ad-lead">
              홈에서 프로젝트와 연구 관심이 나오는 순서를 적은 <code>content/order.json</code> 입니다. 글 자체는 원본 편집 탭에서 고칩니다.
            </p>
            {orderValue ? <FieldEditor field={order} value={orderValue} context={context} bare onChange={next => setJson(PATHS.order, next)} /> : <Broken path={PATHS.order} />}
          </>
        )}
      </div>
    </div>
  );
}

/** 한국어 원문과 어긋난 영어를 찾아 알려 줍니다. 저장을 막지 않습니다. */
export function TranslationPanel({ draft, check, setJson }: PanelProps) {
  const report = useMemo(() => translationReport(check, draft), [check, draft]);
  const dictionary = useMemo(() => parsed<Record<string, string>>(draft[PATHS.printEnglish]), [draft]);
  const revisions = useMemo(() => parsed<Record<string, string>>(draft[PATHS.revisions]), [draft]);
  const [english, setEnglish] = useState<Record<string, string>>({});
  if (!check.content || !check.print) return <p className="ad-bad">검사 오류가 있어 번역을 점검할 수 없습니다. 오른쪽의 문제를 먼저 고쳐 주세요.</p>;
  if (!dictionary || !revisions) return <Broken path={!dictionary ? PATHS.printEnglish : PATHS.revisions} />;

  const entryFor = (key: string): unknown => {
    const content = check.content;
    if (!content) return undefined;
    if (key.startsWith("project:")) return content.projects.find(item => `project:${item.slug}` === key);
    if (key.startsWith("research:")) return content.research.find(item => `research:${item.slug}` === key);
    return content.education.find((item, index) => (item.id ?? `education:${index}`) === key);
  };

  return (
    <div className="ad-main">
      <section className="ad-block">
        <h2>포트폴리오 보기의 영어 문장</h2>
        <p className="ad-lead">
          포트폴리오 보기의 영어는 한국어 원문을 열쇠로 쓰는 사전(<code>content/i18n/print.en.json</code>)에서 옵니다. 원문을 고치면 그 문장만 영어 화면에서 한국어로 나옵니다. 아래에 영어를 적어 사전에 넣으면 다시 영어로 나옵니다.
        </p>
        {report.missing.length === 0 ? (
          <p className="ad-ok">모든 문장에 영어가 있습니다.</p>
        ) : (
          <table className="ad-table">
            <thead>
              <tr>
                <th>한국어 원문 ({report.missing.length})</th>
                <th>영어</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {report.missing.map(source => (
                <tr key={source}>
                  <td style={{ width: "42%" }}>{source}</td>
                  <td>
                    <textarea rows={2} value={english[source] ?? ""} aria-label={`${source} 의 영어`} onChange={event => setEnglish({ ...english, [source]: event.target.value })} />
                  </td>
                  <td className="ad-tight">
                    <button
                      type="button"
                      disabled={!(english[source] ?? "").trim()}
                      onClick={() => {
                        setJson(PATHS.printEnglish, { ...dictionary, [source]: (english[source] ?? "").trim() });
                        const { [source]: _used, ...rest } = english;
                        setEnglish(rest);
                      }}
                    >
                      사전에 넣기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {report.unused.length > 0 && (
          <p style={{ marginTop: 10 }}>
            <span className="ad-muted">지금 보기에 나오지 않는 사전 문장이 {report.unused.length}개 있습니다. </span>
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`쓰이지 않는 사전 문장 ${report.unused.length}개를 지울까요?`)) return;
                const unused = new Set(report.unused);
                setJson(PATHS.printEnglish, Object.fromEntries(Object.entries(dictionary).filter(([key]) => !unused.has(key))));
              }}
            >
              쓰이지 않는 문장 지우기
            </button>
          </p>
        )}
      </section>

      <section className="ad-block">
        <h2>홈과 자세히 보기의 영어</h2>
        <p className="ad-lead">
          프로젝트, 연구 관심, 이력의 영어는 <code>content/i18n/en.json</code> 에 있고, 한국어 원문이 바뀌면 그 항목의 영어를 숨깁니다. 영어를 원문에 맞게 고친 뒤 확인함을 누르면 다시 보입니다.
        </p>
        {report.stale.length === 0 ? (
          <p className="ad-ok">원문과 어긋난 항목이 없습니다.</p>
        ) : (
          <table className="ad-table">
            <thead>
              <tr>
                <th>영어가 숨겨진 항목 ({report.stale.length})</th>
                <th>열쇠</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {report.stale.map(item => (
                <tr key={item.key}>
                  <td>{item.title}</td>
                  <td className="ad-muted">{item.key}</td>
                  <td className="ad-tight">
                    <button
                      type="button"
                      onClick={() => {
                        const entry = entryFor(item.key);
                        if (!entry) return;
                        if (!window.confirm(`${item.title}\n영어 문장을 지금 원문에 맞게 고쳤나요? 확인함으로 표시하면 영어가 다시 보입니다.`)) return;
                        setJson(PATHS.revisions, { ...revisions, [item.key]: contentRevision(entry) });
                      }}
                    >
                      영어를 확인함
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

const toEditor = (text: string) => text.replace(/\r\n/g, "\n");

/** 초안 상태의 프로젝트 글을 새로 만듭니다. 글은 만든 뒤 아래 편집 칸에서 채웁니다. */
function NewProject({ draft, setDraft, onCreated }: Pick<PanelProps, "draft" | "setDraft"> & { onCreated: (path: string) => void }) {
  const [input, setInput] = useState({ slug: "", name: "", period: "", desc: "" });
  const touched = Object.values(input).some(value => value !== "");
  const problem = newProjectProblem(draft, input);
  const field = (key: keyof typeof input, label: string, help: string) => (
    <div className="ad-field">
      <span className="ad-label">
        <label htmlFor={`ad-new-project-${key}`}>{label}</label>
        <small>{help}</small>
      </span>
      <input id={`ad-new-project-${key}`} type="text" value={input[key]} onChange={event => setInput({ ...input, [key]: event.target.value })} />
    </div>
  );
  return (
    <details className="ad-item ad-new-file">
      <summary>
        <span className="ad-item-title">새 프로젝트 글 만들기</span>
      </summary>
      <div className="ad-item-body">
        <p className="ad-lead">
          <code>content/projects/</code> 에 초안(draft) 글을 만들고 표시 순서 끝에 넣습니다. 초안은 사이트에 나오지 않습니다. 글을 채우고 기술 탭에서 근거를 단 뒤 <code>status: published</code> 로 바꾸면 공개됩니다.
        </p>
        <div className="ad-form-grid">
          {field("slug", "slug", "주소와 파일 이름. 영문 소문자, 숫자, 하이픈")}
          {field("period", "기간", "예: 2026.09 ~ 2026.12")}
          {field("name", "이름", "프로젝트 제목")}
          {field("desc", "한 줄 설명", "목록에 보이는 요약")}
        </div>
        {touched && problem && <p className="ad-bad">{problem}</p>}
        <button
          type="button"
          className="ad-add"
          disabled={Boolean(problem)}
          onClick={() => {
            setDraft(newProjectFile(draft, input));
            onCreated(projectPath(input.slug.trim()));
            setInput({ slug: "", name: "", period: "", desc: "" });
          }}
        >
          초안 글 만들기
        </button>
      </div>
    </details>
  );
}

/** 파일을 글 그대로 고칩니다. 폼에 없는 칸과 프로젝트, 연구 글(mdx)은 여기서 고칩니다. */
export function RawPanel({ draft, original, setText, setDraft, canEdit, revert }: PanelProps & { canEdit: (path: string) => boolean; revert: (path: string) => void }) {
  const paths = useMemo(() => Object.keys(draft).sort(), [draft]);
  const [path, setPath] = useState(PATHS.print as string);
  const current = paths.includes(path) ? path : (paths[0] ?? "");
  const value = draft[current] ?? "";
  const editable = canEdit(current);
  const isJson = current.endsWith(".json");
  let jsonError = "";
  if (isJson)
    try {
      JSON.parse(value);
    } catch (error) {
      jsonError = error instanceof Error ? error.message : String(error);
    }
  const changed = value !== original[current];
  // 새로 만든 파일은 원본이 없으므로 지금 글의 줄바꿈을 따릅니다.
  const previous = original[current] ?? value;
  return (
    <div className="ad-main">
      <h2>원본 편집</h2>
      <p className="ad-lead">
        파일의 글을 그대로 고칩니다. 프로젝트와 연구 관심의 글(mdx), 지식 목록처럼 폼이 없는 파일은 여기서 고치고, 저장 전 검사는 다른 탭과 똑같이 받습니다.
      </p>
      <NewProject draft={draft} setDraft={setDraft} onCreated={setPath} />
      <div className="ad-raw-bar">
        <select value={current} aria-label="파일" onChange={event => setPath(event.target.value)}>
          {paths.map(item => (
            <option key={item} value={item}>
              {item}
              {original[item] === undefined ? " (새 파일)" : draft[item] !== original[item] ? " (바뀜)" : ""}
              {canEdit(item) ? "" : " (읽기 전용)"}
            </option>
          ))}
        </select>
        {isJson && editable && (
          <button type="button" disabled={Boolean(jsonError) || isCanonicalJson(value)} onClick={() => setText(current, serializeJson(JSON.parse(value), previous))}>
            형식 맞추기
          </button>
        )}
        <button type="button" disabled={!changed} onClick={() => revert(current)}>
          {original[current] === undefined ? "이 파일 만들지 않기" : "이 파일 되돌리기"}
        </button>
      </div>
      {!editable && <p className="ad-muted">자동으로 갱신되는 파일이라 읽기만 합니다.</p>}
      {jsonError && <p className="ad-bad">JSON 형식 오류: {jsonError}</p>}
      <textarea
        key={current}
        className="ad-raw"
        spellCheck={false}
        readOnly={!editable}
        aria-label={`${current} 의 글`}
        value={toEditor(value)}
        onChange={event => setText(current, matchEol(event.target.value, previous))}
      />
    </div>
  );
}
