/*
 * 기술 탭: 기술 추가와 삭제, 사이트 기술 스택의 묶음과 순서, PDF 기술 표.
 * 사이트 기술 스택은 지식 목록에서 계산하므로, 추가 폼은 저장 전에 같은 검사를 돌려 결과를 먼저 보여 줍니다.
 */
import { useDeferredValue, useMemo, useState } from "react";
import { STACK_GROUP_BY_DOMAIN } from "@/content/knowledge";
import type { DomainId } from "@/content/knowledgeTypes";
import { checkDraft, PATHS, type DraftCheck, type Files } from "./draft";
import { FieldEditor, moved, type FormContext } from "./forms";
import { printSkills } from "./specs";
import { addEvidence, addTech, evidenceChoices, evidenceText, nodeChoices, quoteCandidates, removeTech, techId, techRows, type EvidenceInput, type EvidenceMode, type TechInput, type TechRow } from "./techOps";

interface Group {
  label: string;
  items: string[];
}

/** 기술 이름이 아니라 일하는 방식을 적어 둔 묶음. 항목을 그대로 보여 줍니다. */
const FREE_GROUP = "아이디어 구체화와 팀 개발 진행";

export interface PanelProps {
  draft: Files;
  original: Files;
  reference: Files;
  check: DraftCheck;
  context: FormContext;
  setDraft: (next: Files) => void;
  setJson: (path: string, value: unknown) => void;
  setText: (path: string, text: string) => void;
}

function parsed<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

const MODES: { value: EvidenceMode; label: string }[] = [
  { value: "built", label: "직접 만들거나 쓴 기술" },
  { value: "studied", label: "연구하거나 비교한 기술" },
  { value: "interest", label: "관심 분야로 적은 기술" },
];

/** 검사해 볼 변경: 새 기술 하나, 또는 이미 있는 항목에 더하는 근거 하나 */
type Pending = { tech: TechInput; evidence?: undefined } | { tech?: undefined; evidence: EvidenceInput };

function AddTech({ draft, reference, check, layout, printGroups, setDraft }: Pick<PanelProps, "draft" | "reference" | "check" | "setDraft"> & { layout: Group[]; printGroups: Group[] }) {
  const domains = check.sources?.catalog.domains ?? [];
  const [target, setTarget] = useState<"new" | "existing">("new");
  const [name, setName] = useState("");
  const [customId, setCustomId] = useState<string | null>(null);
  const [domain, setDomain] = useState<string>("ml");
  const [whatKo, setWhatKo] = useState("");
  const [whatEn, setWhatEn] = useState("");
  const [customGroup, setCustomGroup] = useState<number | null>(null);
  const [kind, setKind] = useState<"quote" | "listed">("quote");
  const [node, setNode] = useState("");
  const [source, setSource] = useState("");
  const [quote, setQuote] = useState("");
  const [mode, setMode] = useState<EvidenceMode>("built");
  const [printGroup, setPrintGroup] = useState(-1);
  const [done, setDone] = useState("");

  const existing = target === "existing";
  const nodes = useMemo(() => nodeChoices(check), [check]);
  const picked = nodes.find(item => item.id === node);
  // 근거 문장 후보는 이 이름이 들어 있는 줄에서 찾습니다.
  const label = existing ? (picked?.name ?? "") : name.trim();
  const id = customId ?? techId(name);
  const group = customGroup ?? STACK_GROUP_BY_DOMAIN[domain as DomainId] ?? 0;
  const choices = useMemo(() => evidenceChoices(check), [check]);
  const sourceText = useMemo(() => (source ? evidenceText(source, check, draft, reference) : ""), [source, check, draft, reference]);
  const candidates = useMemo(() => quoteCandidates(sourceText, label), [sourceText, label]);
  const quoteFound = quote !== "" && sourceText.includes(quote);
  const quoted = source !== "" && quote !== "";

  const ready = existing ? node !== "" && quoted : name.trim() !== "" && id !== "" && whatKo.trim() !== "" && (kind === "listed" || quoted);
  // 값이 같으면 같은 객체를 돌려줘야 뒤로 미룬 검사(useDeferredValue)가 한 번만 돕니다.
  const input = useMemo<Pending | null>(() => {
    if (!ready) return null;
    if (existing) return { evidence: { node, source, quote, mode } };
    return { tech: { name, id, domain, whatKo, whatEn, group, printGroup, evidence: kind === "listed" ? "listed" : { source, quote, mode } } };
  }, [ready, existing, node, name, id, domain, whatKo, whatEn, group, printGroup, kind, source, quote, mode]);
  const deferred = useDeferredValue(input);
  const trial = useMemo(() => {
    if (!deferred) return null;
    try {
      const files = deferred.tech ? addTech(draft, deferred.tech) : addEvidence(draft, deferred.evidence);
      const result = checkDraft(files, reference);
      const fresh = result.errors.filter(error => !check.errors.includes(error));
      const shown = deferred.tech ? deferred.tech.name.trim() : (nodes.find(item => item.id === deferred.evidence.node)?.name ?? "");
      const shownIn = result.content?.skills.find(item => item.items.includes(shown))?.label ?? "";
      return { files, fresh, shownIn, failure: "" };
    } catch (error) {
      return { files: null, fresh: [], shownIn: "", failure: error instanceof Error ? error.message : String(error) };
    }
  }, [deferred, draft, reference, check.errors, nodes]);
  const current = trial && deferred === input ? trial : null;
  const passes = Boolean(current && current.files && !current.failure && current.fresh.length === 0);

  const reset = () => {
    setName("");
    setCustomId(null);
    setWhatKo("");
    setWhatEn("");
    setCustomGroup(null);
    setNode("");
    setQuote("");
    setPrintGroup(-1);
  };

  return (
    <section className="ad-block" aria-labelledby="ad-add-tech">
      <h2 id="ad-add-tech">기술 추가</h2>
      <p className="ad-lead">
        사이트 기술 스택에는 근거 문장이 있는 기술만 나옵니다. 아래 칸을 채우면 지식 목록, 근거, 목록 자리를 한 번에 초안에 넣고, 넣기 전에 검사 결과를 먼저 보여 줍니다.
      </p>
      <div className="ad-radio" role="radiogroup" aria-label="더할 것">
        <label>
          <input type="radio" name="ad-tech-target" checked={!existing} onChange={() => setTarget("new")} />새 기술을 더합니다
        </label>
        <label>
          <input type="radio" name="ad-tech-target" checked={existing} onChange={() => setTarget("existing")} />
          이미 있는 기술이나 개념에 근거 문장을 더합니다 (새 프로젝트에서 다시 썼을 때)
        </label>
      </div>

      {existing ? (
        <div className="ad-field" style={{ maxWidth: 520 }}>
          <span className="ad-label">
            <label htmlFor="ad-tech-node">지식 목록의 항목</label>
          </span>
          <select
            id="ad-tech-node"
            value={node}
            onChange={event => {
              setNode(event.target.value);
              setQuote("");
            }}
          >
            <option value="">고르세요</option>
            {nodes.map(item => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.kind})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <div className="ad-form-grid">
            <div className="ad-field">
              <span className="ad-label">
                <label htmlFor="ad-tech-name">이름</label>
                <small>사이트에 보이는 그대로. 예: Milvus</small>
              </span>
              <input id="ad-tech-name" type="text" value={name} onChange={event => setName(event.target.value)} />
            </div>
            <div className="ad-field">
              <span className="ad-label">
                <label htmlFor="ad-tech-id">id</label>
                <small>영문 소문자, 숫자, 하이픈</small>
              </span>
              <input id="ad-tech-id" type="text" value={id} onChange={event => setCustomId(event.target.value)} />
            </div>
            <div className="ad-field">
              <span className="ad-label">
                <label htmlFor="ad-tech-domain">분야</label>
              </span>
              <select id="ad-tech-domain" value={domain} onChange={event => setDomain(event.target.value)}>
                {domains.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title.ko}
                  </option>
                ))}
              </select>
            </div>
            <div className="ad-field">
              <span className="ad-label">
                <label htmlFor="ad-tech-group">사이트 기술 스택의 묶음</label>
              </span>
              <select id="ad-tech-group" value={group} onChange={event => setCustomGroup(Number(event.target.value))}>
                {layout.map((item, index) =>
                  item.label === FREE_GROUP ? null : (
                    <option key={item.label} value={index}>
                      {item.label}
                    </option>
                  )
                )}
              </select>
            </div>
            <div className="ad-field ad-wide">
              <span className="ad-label">
                <label htmlFor="ad-tech-what">한 줄 설명</label>
                <small>지식 지도에서 이 기술을 눌렀을 때 나오는 일반 설명</small>
              </span>
              <input id="ad-tech-what" type="text" value={whatKo} onChange={event => setWhatKo(event.target.value)} />
            </div>
            <div className="ad-field ad-wide">
              <span className="ad-label">
                <label htmlFor="ad-tech-what-en">한 줄 설명 (영어)</label>
                <small>비우면 한국어 설명을 씁니다</small>
              </span>
              <input id="ad-tech-what-en" type="text" value={whatEn} onChange={event => setWhatEn(event.target.value)} />
            </div>
          </div>

          <div className="ad-radio" role="radiogroup" aria-label="근거">
            <span className="ad-label">근거</span>
            <label>
              <input type="radio" name="ad-tech-evidence" checked={kind === "quote"} onChange={() => setKind("quote")} />
              프로젝트, 연구 관심, 이력의 글에 있는 문장을 근거로 씁니다
            </label>
            <label>
              <input type="radio" name="ad-tech-evidence" checked={kind === "listed"} onChange={() => setKind("listed")} />
              기술 목록에만 올립니다 (쓴 기록이 아직 글에 없을 때)
            </label>
          </div>
        </>
      )}

      {(existing || kind === "quote") && (
        <div className="ad-form-grid">
          <div className="ad-field">
            <span className="ad-label">
              <label htmlFor="ad-tech-source">출처</label>
            </span>
            <select
              id="ad-tech-source"
              value={source}
              onChange={event => {
                setSource(event.target.value);
                setQuote("");
              }}
            >
              <option value="">고르세요</option>
              {choices.map(choice => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field">
            <span className="ad-label">
              <label htmlFor="ad-tech-mode">근거의 종류</label>
            </span>
            <select id="ad-tech-mode" value={mode} onChange={event => setMode(event.target.value as EvidenceMode)}>
              {MODES.map(item => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field ad-wide">
            <span className="ad-label">
              <label htmlFor="ad-tech-quote">근거 문장</label>
              <small>출처의 글에 글자 그대로 있어야 합니다</small>
            </span>
            {source !== "" && label !== "" && (
              <div className="ad-candidates">
                {candidates.length === 0 ? (
                  <span className="ad-warn">이 출처의 글에 "{label}" 이(가) 없습니다. 원본 편집에서 글에 먼저 적거나, 다른 출처를 고르세요. 이름이 들어 있지 않은 문장을 근거로 쓰려면 아래 칸에 직접 적습니다.</span>
                ) : (
                  <>
                    <small>이 출처의 글에서 찾은 문장입니다. 누르면 아래 칸에 들어갑니다.</small>
                    {candidates.map(line => (
                      <button type="button" key={line} title={line} aria-pressed={quote === line} onClick={() => setQuote(line)}>
                        {line}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
            <input id="ad-tech-quote" type="text" value={quote} onChange={event => setQuote(event.target.value)} />
            {quote !== "" && source !== "" && <small className={quoteFound ? "ad-ok" : "ad-bad"}>{quoteFound ? "출처의 글에 있는 문장입니다." : "출처의 글에 없는 문장입니다."}</small>}
          </div>
        </div>
      )}

      {!existing && (
        <div className="ad-field" style={{ maxWidth: 420 }}>
          <span className="ad-label">
            <label htmlFor="ad-tech-print">PDF와 포트폴리오 보기의 기술 표</label>
          </span>
          <select id="ad-tech-print" value={printGroup} onChange={event => setPrintGroup(Number(event.target.value))}>
            <option value={-1}>넣지 않음</option>
            {printGroups.map((item, index) => (
              <option key={item.label} value={index}>
                {item.label} 묶음에 넣기
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="ad-verdict" role="status" aria-live="polite">
        {!ready && <span className="ad-muted">{existing ? "항목, 출처, 근거 문장을 채우면 넣기 전에 검사합니다." : "이름, 한 줄 설명, 근거를 채우면 넣기 전에 검사합니다."}</span>}
        {ready && !current && <span className="ad-muted">검사하는 중…</span>}
        {current?.failure && <span className="ad-bad">{current.failure}</span>}
        {current && !current.failure && current.fresh.length > 0 && (
          <>
            <b className="ad-bad">이대로 넣으면 검사에 걸립니다.</b>
            <ul>
              {current.fresh.map(error => (
                <li key={error} className="ad-bad">
                  {error}
                </li>
              ))}
            </ul>
          </>
        )}
        {passes && current && (
          <span className="ad-ok">
            검사를 통과합니다. {current.shownIn ? `사이트 기술 스택의 "${current.shownIn}" 묶음에 나옵니다.` : existing ? "" : "다만 공개된 근거가 없어 사이트 기술 스택에는 나오지 않습니다."}
          </span>
        )}
      </div>
      <button
        type="button"
        className="ad-primary"
        disabled={!passes}
        onClick={() => {
          if (!current?.files) return;
          setDraft(current.files);
          setDone(`${existing ? `${label} 에 근거를 더했습니다.` : `${label} 을(를) 초안에 넣었습니다.`} 위의 저장을 눌러야 파일에 씁니다.`);
          reset();
        }}
      >
        초안에 추가
      </button>
      {done && (
        <p className="ad-ok" role="status" style={{ marginTop: 6 }}>
          {done}
        </p>
      )}
    </section>
  );
}

function status(name: string, free: boolean, rows: Map<string, TechRow>): { text: string; tone: string } {
  if (free) return { text: "그대로 표시", tone: "ad-muted" };
  const row = rows.get(name);
  if (!row) return { text: "숨김: 지식 목록에 없는 이름", tone: "ad-bad" };
  if (row.claims === 0) return { text: "숨김: 공개된 근거 없음", tone: "ad-warn" };
  return { text: `표시, 근거 ${row.claims}건${row.listedOnly ? " (목록 등재만)" : ""}`, tone: "ad-ok" };
}

export function SkillsPanel(props: PanelProps) {
  const { draft, check, context, setDraft, setJson } = props;
  const layout = useMemo(() => parsed<Group[]>(draft[PATHS.skills]), [draft]);
  const print = useMemo(() => parsed<{ records: { skills: Group[] } } & Record<string, unknown>>(draft[PATHS.print]), [draft]);
  const rows = useMemo(() => techRows(check), [check]);
  const byName = useMemo(() => new Map(rows.map(row => [row.name, row])), [rows]);
  const [alsoPrint, setAlsoPrint] = useState(true);
  const [adding, setAdding] = useState<Record<number, string>>({});

  if (!layout || !print) return <p className="ad-bad">content/skills.json 또는 content/print.json 의 JSON 형식이 깨져 있습니다. 원본 편집에서 고쳐 주세요.</p>;

  const writeLayout = (next: Group[]) => setJson(PATHS.skills, next);
  const shown = new Map((check.content?.skills ?? []).map(item => [item.label, item.items]));
  const printNames = new Set(print.records.skills.flatMap(item => item.items));

  const remove = (row: TechRow) => {
    const inPrint = alsoPrint && printNames.has(row.name);
    const message = `${row.name} 기술을 지울까요?\n지식 목록의 항목, 근거 ${row.claims}건, 이 기술에 이어진 관계, 기술 스택 목록의 자리를 함께 지웁니다.${inPrint ? "\nPDF와 포트폴리오 보기의 기술 표에서도 뺍니다." : ""}`;
    if (!window.confirm(message)) return;
    try {
      setDraft(removeTech(draft, row.id, alsoPrint));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : String(error));
    }
  };

  const dormant = rows.filter(row => row.claims === 0);

  return (
    <div className="ad-main">
      {check.content ? (
        <AddTech draft={draft} reference={props.reference} check={check} layout={layout} printGroups={print.records.skills} setDraft={setDraft} />
      ) : (
        <p className="ad-bad">검사 오류가 있어 기술 추가를 쓸 수 없습니다. 오른쪽의 문제를 먼저 고쳐 주세요.</p>
      )}

      <section className="ad-block" aria-labelledby="ad-site-stack">
        <h2 id="ad-site-stack">사이트 기술 스택</h2>
        <p className="ad-lead">
          묶음과 순서는 <code>content/skills.json</code> 에 적습니다. 목록에 있어도 공개된 근거가 없는 이름은 사이트에 나오지 않고, 목록에 없어도 근거가 있는 기술은 분야에 맞는 묶음 끝에 붙습니다.
        </p>
        <label className="ad-check" style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
          <input type="checkbox" checked={alsoPrint} onChange={event => setAlsoPrint(event.target.checked)} />
          기술을 지울 때 PDF와 포트폴리오 보기의 기술 표에서도 뺍니다
        </label>
        {layout.map((item, g) => {
          const free = item.label === FREE_GROUP;
          const automatic = (shown.get(item.label) ?? []).filter(name => !item.items.includes(name));
          return (
            <div className="ad-skill-group" key={g}>
              <div className="ad-skill-group-head">
                <input type="text" value={item.label} aria-label={`${g + 1}번째 묶음 이름`} onChange={event => writeLayout(layout.map((old, at) => (at === g ? { ...old, label: event.target.value } : old)))} />
                <span className="ad-tools">
                  <button type="button" disabled={g === 0} onClick={() => writeLayout(moved(layout, g, -1))} aria-label={`${item.label} 묶음 위로`}>
                    ▲
                  </button>
                  <button type="button" disabled={g === layout.length - 1} onClick={() => writeLayout(moved(layout, g, 1))} aria-label={`${item.label} 묶음 아래로`}>
                    ▼
                  </button>
                  <button
                    type="button"
                    className="ad-danger"
                    onClick={() => {
                      if (window.confirm(`"${item.label}" 묶음을 지울까요? 기술 자체는 지워지지 않습니다.`)) writeLayout(layout.filter((_, at) => at !== g));
                    }}
                  >
                    묶음 삭제
                  </button>
                </span>
              </div>
              <table className="ad-table">
                <tbody>
                  {item.items.map((name, i) => {
                    const state = status(name, free, byName);
                    const row = byName.get(name);
                    const write = (items: string[]) => writeLayout(layout.map((old, at) => (at === g ? { ...old, items } : old)));
                    return (
                      <tr key={`${name}-${i}`}>
                        <td>
                          <b>{name}</b>
                        </td>
                        <td className={state.tone}>{state.text}</td>
                        <td className="ad-tight">
                          <span className="ad-row-actions">
                            <button type="button" disabled={i === 0} onClick={() => write(moved(item.items, i, -1))} aria-label={`${name} 위로`}>
                              ▲
                            </button>
                            <button type="button" disabled={i === item.items.length - 1} onClick={() => write(moved(item.items, i, 1))} aria-label={`${name} 아래로`}>
                              ▼
                            </button>
                            <button type="button" onClick={() => write(item.items.filter((_, at) => at !== i))} aria-label={`${name} 목록에서 빼기`}>
                              목록에서 빼기
                            </button>
                            {row && !free && (
                              <button type="button" className="ad-danger" onClick={() => remove(row)} aria-label={`${name} 기술 삭제`}>
                                기술 삭제
                              </button>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {automatic.map(name => {
                    const row = byName.get(name);
                    return (
                      <tr key={`auto-${name}`}>
                        <td>
                          <b>{name}</b>
                        </td>
                        <td className="ad-muted">표시, 목록에 없어 묶음 끝에 붙음{row ? ` (근거 ${row.claims}건)` : ""}</td>
                        <td className="ad-tight">
                          <span className="ad-row-actions">
                            <button type="button" onClick={() => writeLayout(layout.map((old, at) => (at === g ? { ...old, items: [...old.items, name] } : old)))} aria-label={`${name} 목록에 넣기`}>
                              목록에 넣어 순서 정하기
                            </button>
                            {row && (
                              <button type="button" className="ad-danger" onClick={() => remove(row)} aria-label={`${name} 기술 삭제`}>
                                기술 삭제
                              </button>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="ad-strings" style={{ marginTop: 6 }}>
                <ol>
                  <li>
                    <input
                      type="text"
                      value={adding[g] ?? ""}
                      placeholder={free ? "항목" : "이미 지식 목록에 있는 기술의 이름"}
                      aria-label={`${item.label} 묶음에 넣을 이름`}
                      onChange={event => setAdding({ ...adding, [g]: event.target.value })}
                    />
                    <button
                      type="button"
                      disabled={!(adding[g] ?? "").trim() || item.items.includes((adding[g] ?? "").trim())}
                      onClick={() => {
                        writeLayout(layout.map((old, at) => (at === g ? { ...old, items: [...old.items, (adding[g] ?? "").trim()] } : old)));
                        setAdding({ ...adding, [g]: "" });
                      }}
                    >
                      이름 넣기
                    </button>
                  </li>
                </ol>
              </div>
            </div>
          );
        })}
        <button type="button" className="ad-add" onClick={() => writeLayout([...layout, { label: "새 묶음", items: [] }])}>
          묶음 추가
        </button>
      </section>

      {dormant.length > 0 && (
        <section className="ad-block" aria-labelledby="ad-dormant">
          <h2 id="ad-dormant">근거가 없어 나오지 않는 기술</h2>
          <p className="ad-lead">지식 목록에는 있지만 공개된 근거 문장이 없는 기술입니다. 글에 쓴 기록을 적고 근거를 달거나, 쓰지 않는 항목이면 지웁니다.</p>
          <table className="ad-table">
            <tbody>
              {dormant.map(row => (
                <tr key={row.id}>
                  <td>
                    <b>{row.name}</b> <span className="ad-muted">{row.id}</span>
                  </td>
                  <td className="ad-tight">
                    <button type="button" className="ad-danger" onClick={() => remove(row)}>
                      기술 삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="ad-block" aria-labelledby="ad-print-skills">
        <h2 id="ad-print-skills">PDF와 포트폴리오 보기의 기술 표</h2>
        <p className="ad-lead">
          <code>content/print.json</code> 의 records.skills 입니다. 사이트 기술 스택과 따로 고른 목록이라, 여기에 적은 이름과 순서가 그대로 나옵니다.
        </p>
        <FieldEditor field={printSkills} value={print.records.skills} context={context} onChange={next => setJson(PATHS.print, { ...print, records: { ...print.records, skills: next } })} />
      </section>
    </div>
  );
}
