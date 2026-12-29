/* 콘텐츠 편집 화면의 본체. 로컬 개발 서버에서만 불러옵니다. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { checkContent } from "./checks";
import { EN_PATH, KO_PATH, serializeJson } from "./contentFiles";
import { FieldEditor, type FormContext } from "./forms";
import { SECTIONS } from "./specs";
import { loadContent, saveContent } from "./store";
import "./admin.css";

type Files = Record<string, string>;
type Content = Record<string, unknown>;

const TABS = [
  { id: "ko", label: "한국어", path: KO_PATH },
  { id: "en", label: "영어", path: EN_PATH },
  { id: "raw", label: "원본", path: "" },
] as const;

function parse(text: string): Content | null {
  try {
    return JSON.parse(text) as Content;
  } catch {
    return null;
  }
}

function FormTab({ text, section, onSection, onChange }: { text: string; section: string; onSection: (id: string) => void; onChange: (text: string) => void }) {
  const content = parse(text);
  if (!content) return <p>JSON 형식이 맞지 않아 폼을 열 수 없습니다. 원본 탭에서 고쳐 주세요.</p>;
  const spec = SECTIONS.find(item => item.id === section) ?? SECTIONS[0];
  const projects = Array.isArray(content.projects) ? (content.projects as { slug?: string; name?: string }[]) : [];
  const context: FormContext = { projects: projects.map(project => ({ value: project.slug ?? "", label: project.name ?? "" })) };
  return (
    <div className="ad-split">
      <nav className="ad-subnav" aria-label="항목">
        {SECTIONS.map(item => (
          <button key={item.id} type="button" aria-current={item.id === spec.id} onClick={() => onSection(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>
      <FieldEditor field={spec.field} value={content[spec.id]} context={context} onChange={next => onChange(serializeJson({ ...content, [spec.id]: next }))} />
    </div>
  );
}

function RawTab({ files, onChange }: { files: Files; onChange: (path: string, text: string) => void }) {
  return (
    <>
      {[KO_PATH, EN_PATH].map(path => (
        <section key={path}>
          <h2>{path}</h2>
          <textarea className="ad-raw" aria-label={path} spellCheck={false} value={files[path]} onChange={event => onChange(path, event.target.value)} />
        </section>
      ))}
    </>
  );
}

export default function AdminEditor() {
  const [original, setOriginal] = useState<Files | null>(null);
  const [draft, setDraft] = useState<Files>({});
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("ko");
  const [section, setSection] = useState(SECTIONS[0].id);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { files } = await loadContent();
    const next = Object.fromEntries(files.map(file => [file.path, file.text]));
    setOriginal(next);
    setDraft(next);
  }, []);

  useEffect(() => {
    load().catch((error: Error) => setMessage({ error: true, text: `콘텐츠를 읽지 못했습니다: ${error.message}` }));
  }, [load]);

  const problems = useMemo(() => (original ? checkContent(draft[KO_PATH], draft[EN_PATH]) : []), [original, draft]);
  const changed = original ? Object.keys(original).filter(path => original[path] !== draft[path]) : [];

  if (!original) return <div className="ad-root ad-flash">{message ? <p className="is-error">{message.text}</p> : null}</div>;

  const edit = (path: string, text: string) => {
    setMessage(null);
    setDraft(current => ({ ...current, [path]: text }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const { saved } = await saveContent(changed.map(path => ({ path, text: draft[path] })));
      await load();
      setMessage({ error: false, text: `저장했습니다: ${saved.join(", ")}` });
    } catch (error) {
      setMessage({ error: true, text: `저장하지 못했습니다: ${error instanceof Error ? error.message : String(error)}` });
    } finally {
      setSaving(false);
    }
  };

  const active = TABS.find(item => item.id === tab) ?? TABS[0];
  return (
    <div className="ad-root">
      <header className="ad-head">
        <div className="ad-head-row">
          <h1>콘텐츠 편집</h1>
          <span className={`ad-state ${problems.length ? "is-bad" : "is-ok"}`} role="status">
            {problems.length ? `문제 ${problems.length}건` : "검사 통과"}
          </span>
          <span className="ad-where">바뀐 파일 {changed.length}개</span>
          <button
            type="button"
            disabled={changed.length === 0 || saving}
            onClick={() => {
              if (window.confirm("저장하지 않은 변경을 모두 버릴까요?")) setDraft(original);
            }}
          >
            되돌리기
          </button>
          <button type="button" className="ad-primary" disabled={changed.length === 0 || problems.length > 0 || saving} onClick={() => void save()}>
            저장
          </button>
          <span className="ad-head-links">
            <a href="/" target="_blank" rel="noreferrer">
              사이트
            </a>
            <a href="/print" target="_blank" rel="noreferrer">
              인쇄본
            </a>
          </span>
        </div>
        <div className="ad-tabs" role="tablist">
          {TABS.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={item.id === tab} onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </header>
      {message && (
        <div className="ad-flash">
          <p className={message.error ? "is-error" : undefined}>{message.text}</p>
        </div>
      )}
      <div className="ad-body">
        <main className="ad-main">
          {tab === "raw" ? (
            <RawTab files={draft} onChange={edit} />
          ) : (
            <FormTab key={tab} text={draft[active.path]} section={section} onSection={setSection} onChange={text => edit(active.path, text)} />
          )}
        </main>
        <aside className="ad-side">
          <section>
            <h2>검사 결과</h2>
            {problems.length ? (
              <ul className="ad-errors">
                {problems.map(problem => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            ) : (
              <p className="ad-none">형식과 영어 수치가 모두 맞습니다.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
