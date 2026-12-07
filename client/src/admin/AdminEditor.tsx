/*
 * 콘텐츠 편집 화면의 본체. 로컬 개발 서버에서만 불러옵니다 (pages/Admin.tsx).
 * content 폴더의 파일을 읽어 초안으로 들고 있다가, 저장 전 검사를 통과한 변경만 저장소에 씁니다.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isEditablePath, matchEol, serializeJson } from "./contentFiles";
import { changedPaths, checkDraft, type DraftCheck, type Files } from "./draft";
import type { FormContext } from "./forms";
import { PrintPanel, ProfilePanel, RawPanel, TranslationPanel } from "./panels";
import { SkillsPanel, type PanelProps } from "./SkillsPanel";
import { localDevStore, type ContentStore } from "./store";
import "./admin.css";

const TABS = [
  { id: "skills", label: "기술" },
  { id: "portfolio", label: "포트폴리오와 PDF" },
  { id: "profile", label: "프로필과 이력" },
  { id: "translation", label: "번역 점검" },
  { id: "raw", label: "원본 편집" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const FLASH_KEY = "namuori:admin-saved";

/** PDF 포트폴리오의 내용이 바뀔 수 있는 파일 */
const PRINT_INPUTS = /^content\/(?:print|profile|education)\.json$|^content\/projects\//;

interface Loaded {
  original: Files;
  reference: Files;
  editable: Set<string>;
}

function tabFromHash(): TabId {
  const id = window.location.hash.slice(1);
  return TABS.some(tab => tab.id === id) ? (id as TabId) : "skills";
}

export default function AdminEditor({ store = localDevStore }: { store?: ContentStore }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [draft, setDraftState] = useState<Files>({});
  /** 검사를 마친 초안. 입력이 멈춘 뒤에 따라옵니다. */
  const [checked, setChecked] = useState<Files | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<{ error: boolean; text: string } | null>(null);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [preview, setPreview] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const snapshot = await store.load();
      const original = Object.fromEntries(snapshot.files.map(file => [file.path, file.text]));
      setLoaded({
        original,
        reference: Object.fromEntries(snapshot.reference.map(file => [file.path, file.text])),
        editable: new Set(snapshot.files.filter(file => file.editable).map(file => file.path)),
      });
      setDraftState(original);
      setChecked(original);
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, [store]);

  useEffect(() => {
    void load();
    // 저장하면서 화면이 새로 고쳐진 경우에도 저장했다는 것을 알려 줍니다.
    const saved = window.sessionStorage.getItem(FLASH_KEY);
    if (saved) {
      window.sessionStorage.removeItem(FLASH_KEY);
      setFlash({ error: false, text: `저장했습니다: ${saved}` });
    }
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => setChecked(draft), 250);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const check = useMemo<DraftCheck | null>(() => (loaded && checked ? checkDraft(checked, loaded.reference, loaded.original) : null), [loaded, checked]);
  const pending = checked !== draft;
  const changed = useMemo(() => (loaded ? changedPaths(loaded.original, draft) : []), [loaded, draft]);

  // 저장하는 동안에는 개발 서버가 화면을 새로 고칠 수 있으므로 떠나기 경고를 띄우지 않습니다.
  const savingNow = useRef(false);
  useEffect(() => {
    if (changed.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!savingNow.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed.length]);

  // 고르기 칸의 목록은 마지막으로 검사를 통과한 콘텐츠에서 가져옵니다.
  const lastContent = useRef<DraftCheck["content"]>(null);
  if (check?.content) lastContent.current = check.content;
  const content = lastContent.current;
  const context = useMemo<FormContext>(
    () => ({
      projects: (content?.projects ?? []).map(project => ({ value: project.slug, label: `${project.name} (${project.slug})` })),
      papers: (content?.education ?? []).filter(entry => entry.type === "publication" && entry.id).map(entry => ({ value: entry.id as string, label: `${entry.degree} (${entry.id})` })),
    }),
    [content]
  );

  if (loadError)
    return (
      <div className="ad-root">
        <div className="ad-flash">
          <p className="is-error">
            콘텐츠를 읽지 못했습니다: {loadError}. <code>pnpm dev</code> 로 띄운 주소(localhost)에서 열었는지 확인해 주세요.
          </p>
        </div>
      </div>
    );
  if (!loaded || !check) return <div className="ad-root" style={{ padding: 24 }}>콘텐츠를 읽는 중…</div>;

  const edit = (next: Files) => {
    setFlash(null);
    setDraftState(next);
  };
  // 편집 화면에서 새로 만든 파일은 원본에 없으므로 경로 규칙으로 판단합니다.
  const isNew = (path: string) => loaded.original[path] === undefined;
  const canEdit = (path: string) => (isNew(path) ? isEditablePath(path) : loaded.editable.has(path));
  const setText = (path: string, text: string) => {
    if (!canEdit(path)) return;
    edit({ ...draft, [path]: text });
  };
  const setJson = (path: string, value: unknown) => setText(path, serializeJson(value, loaded.original[path]));
  const setDraft = (next: Files) => {
    // 읽기 전용 파일은 초안에서도 바꾸지 않고, 줄바꿈은 원본을 따릅니다. 새 파일은 받은 글 그대로 둡니다.
    const safe: Files = {};
    for (const [path, text] of Object.entries(next)) {
      if (isNew(path)) {
        if (isEditablePath(path)) safe[path] = text;
      } else safe[path] = loaded.editable.has(path) ? matchEol(text, loaded.original[path]) : loaded.original[path];
    }
    edit(safe);
  };
  const revert = (path: string) => {
    const next = { ...draft };
    if (isNew(path)) delete next[path];
    else next[path] = loaded.original[path];
    edit(next);
  };

  const canSave = changed.length > 0 && !pending && !saving && check.errors.length === 0;
  const save = async () => {
    if (!canSave) return;
    const changes = changed.map(path => ({ path, text: draft[path] }));
    setSaving(true);
    savingNow.current = true;
    window.sessionStorage.setItem(FLASH_KEY, changed.join(", "));
    try {
      const result = await store.save(changes);
      await load();
      setFlash({ error: false, text: `저장했습니다: ${result.saved.join(", ")}` });
      setPreviewKey(key => key + 1);
    } catch (error) {
      setFlash({ error: true, text: `저장하지 못했습니다: ${error instanceof Error ? error.message : String(error)}` });
    } finally {
      window.sessionStorage.removeItem(FLASH_KEY);
      savingNow.current = false;
      setSaving(false);
    }
  };

  const panel: PanelProps = { draft, original: loaded.original, reference: loaded.reference, check, context, setDraft, setJson, setText };
  const state = pending ? { tone: "is-wait", text: "검사하는 중…" } : check.errors.length ? { tone: "is-bad", text: `문제 ${check.errors.length}건` } : { tone: "is-ok", text: "검사 통과" };
  const notes = [...check.notes];
  if (changed.some(path => PRINT_INPUTS.test(path)))
    notes.push("PDF 포트폴리오에 나오는 글이 바뀌면 인쇄본 회귀 스냅숏을 갱신해야 테스트가 통과합니다: pnpm vitest run -u src/print/PrintPortfolio.regression.test.tsx");

  return (
    <div className="ad-root">
      <header className="ad-head">
        <div className="ad-head-row">
          <h1>콘텐츠 편집</h1>
          <span className="ad-where">저장 위치: {store.label}</span>
          <span className={`ad-state ${state.tone}`} role="status">
            {state.text}
          </span>
          <span className="ad-where">바뀐 파일 {changed.length}개</span>
          <button
            type="button"
            disabled={changed.length === 0 || saving}
            onClick={() => {
              if (window.confirm("저장하지 않은 변경을 모두 버릴까요?")) edit(loaded.original);
            }}
          >
            되돌리기
          </button>
          <button type="button" className="ad-primary" disabled={!canSave} onClick={() => void save()}>
            {saving ? "저장하는 중…" : "저장"}
          </button>
          <span className="ad-head-links">
            <a href="/portfolio" target="_blank" rel="noreferrer">
              포트폴리오 보기
            </a>
            <a href="/print" target="_blank" rel="noreferrer">
              PDF
            </a>
            <a href="/" target="_blank" rel="noreferrer">
              홈
            </a>
          </span>
        </div>
        <div className="ad-tabs" role="tablist" aria-label="편집 대상">
          {TABS.map(item => (
            <button
              type="button"
              role="tab"
              key={item.id}
              aria-selected={tab === item.id}
              onClick={() => {
                window.history.replaceState(null, "", `#${item.id}`);
                setTab(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {flash && (
        <div className="ad-flash" role="status">
          <p className={flash.error ? "is-error" : undefined}>{flash.text}</p>
        </div>
      )}

      <div className={`ad-body${preview ? " has-preview" : ""}`}>
        <div role="tabpanel">
          {tab === "skills" && <SkillsPanel {...panel} />}
          {tab === "portfolio" && <PrintPanel {...panel} />}
          {tab === "profile" && <ProfilePanel {...panel} />}
          {tab === "translation" && <TranslationPanel {...panel} />}
          {tab === "raw" && <RawPanel {...panel} canEdit={canEdit} revert={revert} />}
        </div>

        <aside className="ad-side" aria-label="검사와 변경">
          <section>
            <h2>저장 전 검사</h2>
            {check.errors.length === 0 ? (
              <p className="ad-ok">{pending ? "검사하는 중…" : "문제 없음. 빌드와 같은 검사(콘텐츠 형식, 지식 근거, PDF 참조)를 통과했습니다."}</p>
            ) : (
              <ul className="ad-errors">
                {check.errors.slice(0, 40).map((error, index) => (
                  <li key={`${index}-${error}`}>{error}</li>
                ))}
                {check.errors.length > 40 && <li>그 밖에 {check.errors.length - 40}건</li>}
              </ul>
            )}
          </section>
          {notes.length > 0 && (
            <section>
              <h2>알림</h2>
              <ul className="ad-notes">
                {notes.map(note => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2>바뀐 파일</h2>
            {changed.length === 0 ? (
              <p className="ad-none">없음</p>
            ) : (
              <ul className="ad-changed">
                {changed.map(path => (
                  <li key={path}>
                    <span>
                      {path}
                      {isNew(path) ? " (새 파일)" : ""}
                    </span>
                    <button type="button" onClick={() => revert(path)}>
                      {isNew(path) ? "만들지 않기" : "되돌리기"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="ad-preview">
            <h2>미리보기</h2>
            <p className="ad-none" style={{ marginBottom: 6 }}>
              저장한 내용이 보입니다. 저장하면 새로 불러옵니다.
            </p>
            <button type="button" onClick={() => setPreview(!preview)} aria-expanded={preview}>
              {preview ? "미리보기 닫기" : "포트폴리오 보기 미리보기"}
            </button>
            {preview && <iframe key={previewKey} src="/portfolio" title="포트폴리오 보기 미리보기" style={{ marginTop: 8 }} />}
          </section>
        </aside>
      </div>
    </div>
  );
}
