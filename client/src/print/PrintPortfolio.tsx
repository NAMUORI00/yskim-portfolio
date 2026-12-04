import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import type { ProjectEntry } from "@/content/types";
import { projectBlocks, submissionIntroduction } from "@/submission/model";
import { projectDiagram } from "@/submission/presentation";
import { BLIND_NOTICE, BLIND_TITLE } from "./blind";
import {
  aboutParagraphs,
  careers,
  degrees,
  isBlindRequest,
  normalSource,
  plain,
  printItems,
  printSource,
  projectBySlug,
  publications,
  readHandoff,
  repoUrl,
  sectionText,
  sheets,
  shortUrl,
  sourceText,
  type FlowRow,
  type PrintItem,
  type PrintProject,
  type PrintSource,
  type Sheet as SheetInfo,
} from "./printModel";
import "./PrintPortfolio.css";

const SheetsContext = createContext<SheetInfo[]>(sheets());
const IntroContext = createContext(submissionIntroduction);
const ItemsContext = createContext<PrintItem[]>(printItems());
/** 일반 판과 블라인드 판이 읽는 자료 */
const SourceContext = createContext<PrintSource>(normalSource);
const useSource = () => useContext(SourceContext);
const pad = (n: number) => String(n).padStart(2, "0");

/** 한 줄에 남겨야 하는 고유명사와 수치 묶음 (중간에서 줄을 바꾸지 않음) */
const KEEP_TOGETHER =
  /GitHub Actions|Gemma 4 E2B|Google Vision API|Hugging ?Face|LiteRT-LM|NVIDIA Container Toolkit|Spring Boot|Spring Security|Container Toolkit|IEEE Access\(SCIE\)|nDCG@10|DOI \S+|10\.\d{4,}\/[^\s,]+|\d+(?:\.\d+)? \/ \d+(?:\.\d+)?|\d+\/\d+|\d{4}\.\d{2} (?:~|—) (?:\d{4}\.\d{2}(?: 졸업 예정)?|현재)|\d+(?:\.\d+)?(?:%|건|편|개|쪽)/g;

/** 글 안의 고유명사와 수치 묶음을 줄바꿈 없는 조각으로 감쌉니다. 글자 자체는 바꾸지 않습니다. */
function T({ children }: { children: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of Array.from(children.matchAll(KEEP_TOGETHER))) {
    const start = match.index ?? 0;
    if (start > last) parts.push(children.slice(last, start));
    parts.push(
      <span className="pp-nw" key={start}>
        {match[0]}
      </span>
    );
    last = start + match[0].length;
  }
  if (last < children.length) parts.push(children.slice(last));
  return <>{parts}</>;
}
/** 논문 링크 가운데 DOI 주소에서 DOI 번호만 꺼냅니다. */
const doiOf = (links: { href: string }[]) =>
  links.find(link => /^https:\/\/doi\.org\//.test(link.href))?.href.replace(/^https:\/\/doi\.org\//, "") ?? "";

function usePages() {
  const list = useContext(SheetsContext);
  return { list, total: list.length, pageOf: (id: string) => list.findIndex(sheet => sheet.id === id) + 1 };
}

function Sheet({ id, section, children, className = "" }: { id: string; section: string; children: ReactNode; className?: string }) {
  const { pageOf, total } = usePages();
  const { content, blind } = useSource();
  const n = pageOf(id);
  const cover = id === "cover";
  return (
    <section className={`pp-sheet ${className}`} id={`pp-${id}`} aria-label={`${n}쪽 ${section}`}>
      {!cover && (
        <header className="pp-run">
          <span>{blind ? "포트폴리오" : `${content.profile.name} 포트폴리오`}</span>
          <span>{section}</span>
        </header>
      )}
      <div className="pp-body">{children}</div>
      {!cover && (
        <footer className="pp-foot">
          <span>{blind ? "" : shortUrl(content.site.url)}</span>
          <span className="pp-num">
            {pad(n)} / {pad(total)}
          </span>
        </footer>
      )}
    </section>
  );
}

function Node({ title, sub, highlight }: { title: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`pp-node${highlight ? " is-key" : ""}`}>
      <b>{title}</b>
      {sub && <small>{sub}</small>}
    </div>
  );
}

/** 우회 상자에서 다음 상자로 돌아오는 점선 화살표. 그려진 상자의 자리를 재서 잇습니다. */
function useReturnPath(active: boolean) {
  const rowRef = useRef<HTMLDivElement>(null);
  const fromRef = useRef<HTMLDivElement>(null);
  const toRef = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState("");
  useLayoutEffect(() => {
    if (!active) return;
    const measure = () => {
      const row = rowRef.current?.getBoundingClientRect();
      const from = fromRef.current?.getBoundingClientRect();
      const to = toRef.current?.getBoundingClientRect();
      if (!row || !from || !to || to.width === 0) return;
      const x = to.left + to.width / 2 - row.left;
      const top = to.bottom - row.top + 1.5;
      if (from.right - row.left >= x - 4) {
        setPath(`M ${x} ${from.top - row.top} V ${top}`);
      } else {
        const y = from.top + from.height / 2 - row.top;
        setPath(`M ${from.right - row.left} ${y} H ${x} V ${top}`);
      }
    };
    measure();
    void document.fonts?.ready.then(measure);
  }, [active]);
  return { rowRef, fromRef, toRef, path };
}

function Flow({ figure }: { figure: PrintProject["figure"] }) {
  const fallback = figure.fallback;
  const back = useReturnPath(Boolean(fallback));
  const rows = figure.rows.map((row: FlowRow, r) => (
    <div className="pp-flow-row" key={r}>
      {row.label && <div className="pp-flow-label">{row.label}</div>}
      <div className="pp-flow" ref={fallback?.row === r ? back.rowRef : undefined}>
        {row.nodes.map((node, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="pp-arrow" aria-hidden="true" />}
            <div className="pp-node-wrap" ref={fallback?.row === r && fallback.node + 1 === i ? back.toRef : undefined}>
              <Node {...node} />
              {fallback && fallback.row === r && fallback.node === i && (
                <div className="pp-fallback">
                  <span className="pp-down" aria-hidden="true" />
                  <div ref={back.fromRef}>
                    <b>{fallback.title}</b>
                    <small>{fallback.text}</small>
                  </div>
                </div>
              )}
            </div>
          </Fragment>
        ))}
        {fallback?.row === r && back.path && (
          <svg className="pp-return" aria-hidden="true">
            <defs>
              <marker id="pp-return-head" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M0,0 L6,3 L0,6 z" />
              </marker>
            </defs>
            <path d={back.path} markerEnd="url(#pp-return-head)" />
          </svg>
        )}
        {figure.outcomes && r === figure.rows.length - 1 && (
          <>
            <span className="pp-arrow" aria-hidden="true" />
            <div className="pp-fork">
              {figure.outcomeLabel && <span className="pp-fork-label">{figure.outcomeLabel}</span>}
              {figure.outcomes.map((outcome, k) => (
                <div className={`pp-outcome${k === 0 ? " is-yes" : " is-no"}`} key={outcome.title}>
                  <b>{outcome.title}</b>
                  <small>{outcome.text}</small>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  ));
  return figure.boundary ? (
    <div className="pp-boundary">
      <span className="pp-boundary-label">{figure.boundary}</span>
      {rows}
    </div>
  ) : (
    <>{rows}</>
  );
}

function Example({ example }: { example: NonNullable<PrintProject["figure"]["example"]> }) {
  return (
    <table className="pp-table pp-example">
      <thead>
        <tr>
          <th>센서</th>
          <th>전체 재생성</th>
          <th>부분 갱신</th>
        </tr>
      </thead>
      <tbody>
        {example.sentences.map(sentence => {
          const changed = sentence.sensor === example.changed;
          const next = sentence.after ?? sentence.before;
          return (
            <tr key={sentence.sensor}>
              <td className="pp-when">{sentence.sensor}</td>
              <td className="is-rewritten">
                {next} <span className="pp-mark">(다시 생성)</span>
              </td>
              <td className={changed ? "is-rewritten" : "is-kept"}>
                {changed ? next : sentence.before} <span className="pp-mark">{changed ? "(다시 생성)" : "(유지)"}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
      <caption>
        예시. {example.changed} 값이 바뀐 경우. 부분 갱신은 {example.changed} 문장만 다시 생성하고 나머지 문장은 유지합니다.
      </caption>
    </table>
  );
}

function Results({ project, no }: { project: PrintProject; no: number }) {
  // 모든 행의 비교 기준이 같으면 표 제목으로 올리고 비교 기준 칸은 두지 않습니다.
  const baselines = project.results.some(row => row.baseline);
  return (
    <table className={`pp-table pp-results${baselines ? "" : " is-titled"}`}>
      <caption>
        표 {no}. {project.resultsTitle ?? "결과"}
      </caption>
      <colgroup>
        <col className="pp-col-metric" />
        {baselines && <col className="pp-col-base" />}
        <col className="pp-col-num" />
        <col className="pp-col-num" />
      </colgroup>
      <thead>
        <tr>
          <th>지표</th>
          {baselines && <th>비교 기준</th>}
          <th className="pp-num-col">기존</th>
          <th className="pp-num-col">결과</th>
        </tr>
      </thead>
      <tbody>
        {project.results.map(row => (
          <tr key={row.metric}>
            <td>{row.metric}</td>
            {baselines && (
              <td>
                <T>{row.baseline}</T>
              </td>
            )}
            <td className="pp-num-col">{row.before ?? "기준"}</td>
            <td className="pp-num-col pp-result">{row.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProjectHead({ index, title, status, summary }: { index: number; title: string; status: string; summary: string }) {
  return (
    <>
      <div className="pp-kicker">프로젝트 {index + 1}</div>
      <h1 className="pp-title">{title}</h1>
      <p className="pp-status">{status}</p>
      <p className="pp-lead">
        <T>{summary}</T>
      </p>
    </>
  );
}

/** 프로젝트 쪽 왼쪽 메타. 공개 저장소는 쪽 아래 한 곳에만 적고, 비공개일 때만 여기에 밝힙니다. */
function Meta({ period, role, tags, privateRepo }: { period?: string; role?: string; tags: string[]; privateRepo?: boolean }) {
  return (
    <aside className="pp-meta">
      {period && (
        <dl>
          <dt>기간</dt>
          <dd className="pp-nw">{period}</dd>
        </dl>
      )}
      {role && (
        <dl>
          <dt>맡은 역할</dt>
          <dd>
            <T>{role}</T>
          </dd>
        </dl>
      )}
      <dl>
        <dt>사용 기술</dt>
        <dd>
          <T>{tags.join(", ")}</T>
        </dd>
      </dl>
      {privateRepo && (
        <dl>
          <dt>GitHub 저장소</dt>
          <dd>비공개</dd>
        </dl>
      )}
    </aside>
  );
}

function ProjectSheet({ project, index }: { project: PrintProject; index: number }) {
  const src = useSource();
  const source = projectBySlug(project.slug, src);
  const role = project.role ?? (source ? sectionText(source.body, "맡은 역할") : "");
  const repo = repoUrl(project, src);
  const fig = index + 2;
  return (
    <Sheet id={`project-${index + 1}`} section={`프로젝트 ${index + 1}`}>
      <ProjectHead index={index} title={project.title} status={project.status} summary={project.summary} />
      <div className="pp-cols">
        <Meta period={project.period ?? source?.period} role={role} tags={source?.tags ?? []} privateRepo={!src.blind && source?.private} />
        <div className="pp-main">
          <h3>문제</h3>
          <p>
            <T>{project.problem}</T>
          </p>
          <h3>접근</h3>
          <p>
            <T>{project.approach}</T>
          </p>
        </div>
      </div>
      <figure className="pp-figure">
        <Flow figure={project.figure} />
        {project.figure.example && <Example example={project.figure.example} />}
        <figcaption>
          그림 {fig}. {project.figure.caption}
        </figcaption>
      </figure>
      <Results project={project} no={index + 1} />
      {project.evaluation && (
        <table className="pp-table pp-compact pp-plain">
          <caption>평가 설계</caption>
          <tbody>
            {project.evaluation.map(row => (
              <tr key={row.title}>
                <td className="pp-label-col">{row.title}</td>
                <td>{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {project.checks && (
        <table className="pp-table pp-compact pp-plain">
          <caption>검증 범위</caption>
          <thead>
            <tr>
              <th>구분</th>
              <th>실행 환경</th>
              <th>확인한 내용</th>
            </tr>
          </thead>
          <tbody>
            {project.checks.map(row => (
              <tr key={row.title}>
                <td className="pp-label-col">{row.title}</td>
                <td>
                  <T>{row.env}</T>
                </td>
                <td>{row.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="pp-notes">
        {project.scope && (
          <p>
            <b>검증 범위</b> {project.scope}
          </p>
        )}
        {project.paper && (
          <p>
            <b>논문</b> <T>{project.paper}</T>
          </p>
        )}
        {repo && (
          <p>
            <b>저장소</b> <span className="pp-url">{shortUrl(repo)}</span>
          </p>
        )}
      </div>
    </Sheet>
  );
}

function GenericProjectSheet({ project, index }: { project: ProjectEntry; index: number }) {
  const blocks = projectBlocks(project, "standard");
  const role = blocks
    .filter(b => /역할/.test(b.heading ?? ""))
    .map(b => b.text)
    .join(" ");
  const sections = new Map<string, string[]>();
  for (const block of blocks) {
    const heading = block.heading || "개요";
    if (/역할|사용 기술/.test(heading) || /^성과:|^Metric:/.test(block.text)) continue;
    sections.set(heading, [...(sections.get(heading) ?? []), block.text]);
  }
  const diagram = projectDiagram(project);
  return (
    <Sheet id={`project-${index + 1}`} section={`프로젝트 ${index + 1}`}>
      <ProjectHead index={index} title={project.name} status={project.period} summary={project.desc} />
      <div className="pp-cols">
        <Meta role={role} tags={project.tags} />
        <div className="pp-main">
          {Array.from(sections).map(([heading, texts]) => (
            <Fragment key={heading}>
              <h3>{heading}</h3>
              {texts.map(text => (
                <p key={text}>{text}</p>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      {diagram.nodes.length > 0 && (
        <figure className="pp-figure">
          <Flow figure={{ caption: "", rows: [{ label: diagram.sequence ? "" : "주요 구성", nodes: diagram.nodes.map(title => ({ title })) }] }} />
          <figcaption>
            그림 {index + 2}. {diagram.sequence ? "처리 흐름" : "주요 구성"}
          </figcaption>
        </figure>
      )}
      <div className="pp-notes">
        {project.metric && (
          <p>
            <b>결과</b> {project.metric}
          </p>
        )}
        {project.link && (
          <p>
            <b>저장소</b> <span className="pp-url">{shortUrl(project.link)}</span>
          </p>
        )}
      </div>
    </Sheet>
  );
}

function Cover() {
  const { content, print, blind } = useSource();
  const { profile } = content;
  const { list, pageOf } = usePages();
  const introduction = useContext(IntroContext);
  return (
    <Sheet id="cover" section="표지" className="pp-cover">
      <div className="pp-cover-top">
        <span>포트폴리오</span>
        <span>{print.edition}</span>
      </div>
      <h1 className="pp-name">{blind ? BLIND_TITLE : profile.name}</h1>
      {!blind && <p className="pp-roman">{profile.romanizedName}</p>}
      <p className="pp-role">{print.cover.role}</p>
      <p className="pp-aff">{print.cover.affiliation}</p>
      <p className="pp-cover-intro">
        <T>{introduction || profile.summaryLead}</T>
      </p>
      <div className="pp-facts">
        {print.cover.facts.map(fact => (
          <div key={fact.label}>
            <div className="pp-fact-v">
              {fact.value}
              <small>{fact.unit}</small>
            </div>
            <b>{fact.label}</b>
            <span>
              <T>{fact.note}</T>
            </span>
          </div>
        ))}
      </div>
      <div className="pp-toc">
        <h2>차례</h2>
        {/* 열 우선 순서: 왼쪽 열을 먼저 채우고 오른쪽 열로 넘어갑니다. */}
        <ol style={{ gridTemplateRows: `repeat(${Math.ceil((list.length - 1) / 2)}, auto)` }}>
          {list.slice(1).map(sheet => (
            <li key={sheet.id}>
              <span>{sheet.title}</span>
              <span className="pp-dots" aria-hidden="true" />
              <span className="pp-num">{pad(pageOf(sheet.id))}</span>
            </li>
          ))}
        </ol>
      </div>
      {blind ? (
        <div className="pp-cover-bottom">
          <p className="pp-cover-note">{BLIND_NOTICE}</p>
        </div>
      ) : (
        <div className="pp-cover-bottom">
          <div>
            <ul className="pp-contacts">
              {profile.contacts.map(contact => (
                <li key={contact.id}>{contact.label}</li>
              ))}
            </ul>
            <p className="pp-cover-note">웹사이트 {shortUrl(content.site.url)}의 내용을 인쇄용으로 정리했습니다.</p>
          </div>
          <div className="pp-qrs">
            <figure>
              <img src="/print/qr-site.svg" alt="namuori.net QR 코드" />
              <figcaption>웹사이트</figcaption>
            </figure>
            <figure>
              <img src="/print/qr-github.svg" alt="GitHub QR 코드" />
              <figcaption>GitHub</figcaption>
            </figure>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function About() {
  const src = useSource();
  const { print } = src;
  return (
    <Sheet id="about" section="자기소개와 이력">
      <h1 className="pp-title">자기소개</h1>
      <div className="pp-about">
        <div className="pp-about-text">
          {aboutParagraphs(src).map((paragraph, i) => (
            <p key={i}>
              <T>{paragraph}</T>
            </p>
          ))}
        </div>
        <aside className="pp-principles">
          <h3>일하는 방식</h3>
          {print.about.principles.map(item => (
            <div key={item.title}>
              <b>{item.title}</b>
              <p>{item.text}</p>
            </div>
          ))}
        </aside>
      </div>
      <h2 className="pp-h2">이력</h2>
      <table className="pp-table pp-timeline">
        <tbody>
          {print.about.timeline.map(item => (
            <tr key={item.what}>
              <td className="pp-when">{item.when}</td>
              <td>
                <b>{item.what}</b>
              </td>
              <td>
                <T>{item.detail}</T>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}

function Research() {
  const r = useSource().print.research;
  const items = useContext(ItemsContext);
  const { pageOf } = usePages();
  const projectNo = (slug: string) => items.findIndex(item => item.slug === slug) + 1;
  /** 그 밖의 영역이 자세히 나오는 쪽: 프로젝트 쪽에 있으면 그 쪽, 아니면 개발 경험 쪽 */
  const areaPage = (slug: string) => {
    const n = projectNo(slug);
    return pad(pageOf(n > 0 ? `project-${n}` : "engineering"));
  };
  return (
    <Sheet id="research" section={r.title}>
      <h1 className="pp-title">{r.title}</h1>
      <p className="pp-lead">
        <T>{r.lead}</T>
      </p>
      <figure className="pp-figure">
        <div className="pp-sys">
          <div className="pp-sys-q">
            <b>{r.question.title}</b>
            <span>{r.question.text}</span>
          </div>
          <div className="pp-sys-h is-in">입력</div>
          <div className="pp-sys-h is-mod">답을 만드는 모듈</div>
          <span className="pp-down pp-sys-qdown" aria-hidden="true" />
          <div className="pp-sys-h is-out">실행</div>
          {r.lanes.map((lane, k) => {
            const n = projectNo(lane.module.project);
            return (
              <Fragment key={lane.module.title}>
                <div className="pp-sys-box is-in" style={{ gridRow: k + 3 }}>
                  <b>{lane.input.title}</b>
                  <span>{lane.input.text}</span>
                </div>
                <span className="pp-arrow pp-sys-arrow" style={{ gridRow: k + 3 }} aria-hidden="true" />
                <div className="pp-sys-box is-mod" style={{ gridRow: k + 3 }}>
                  <b>{lane.module.title}</b>
                  <span>{lane.module.text}</span>
                  <em>{n > 0 ? `프로젝트 ${n}, ${lane.module.status}` : lane.module.status}</em>
                </div>
              </Fragment>
            );
          })}
          <div className="pp-sys-merge" aria-hidden="true" />
          <div className="pp-sys-out">
            {r.outputs.map((item, k) => (
              <Fragment key={item.title}>
                {k > 0 && <span className="pp-down" aria-hidden="true" />}
                <div className={`pp-sys-box${k === 1 ? " is-dark" : ""}`}>
                  <b>{item.title}</b>
                  <span>{item.text}</span>
                </div>
              </Fragment>
            ))}
          </div>
        </div>
        <p className="pp-fnote">배포와 운영: FastAPI, Docker, GitHub Actions 자동 테스트</p>
        <figcaption>그림 1. {r.caption}</figcaption>
      </figure>
      <h2 className="pp-h2">{r.areasTitle}</h2>
      <ol className="pp-areas">
        {r.areas.map(area => (
          <li key={area.title}>
            <b>{area.title}</b>
            <span className="pp-ref">{areaPage(area.slug)}쪽</span>
            <p>{area.text}</p>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

function Engineering() {
  const e = useSource().print.engineering;
  const shown = new Set(useContext(ItemsContext).map(item => item.slug));
  return (
    <Sheet id="engineering" section={e.title}>
      <h1 className="pp-title">{e.title}</h1>
      <div className="pp-entries">
        {e.items
          .filter(item => !shown.has(item.slug))
          .map(item => (
            <article className="pp-entry" key={item.slug}>
              <aside className="pp-entry-meta">
                <T>{item.meta}</T>
              </aside>
              <div>
                <h3>{item.title}</h3>
                <p>
                  <T>{item.text}</T>
                </p>
                {item.steps.length > 0 && (
                  <p className="pp-steps">
                    {item.steps.map((step, i) => (
                      <Fragment key={step}>
                        {i > 0 && <span aria-hidden="true"> → </span>}
                        <span>{step}</span>
                      </Fragment>
                    ))}
                  </p>
                )}
              </div>
            </article>
          ))}
      </div>
    </Sheet>
  );
}

function Undergraduate() {
  const u = useSource().print.undergraduate;
  const shown = new Set(useContext(ItemsContext).map(item => item.slug));
  return (
    <Sheet id="undergraduate" section={u.title}>
      <h1 className="pp-title">{u.title}</h1>
      <p className="pp-lead">
        <T>{u.lead}</T>
      </p>
      <h2 className="pp-h2">수상</h2>
      <table className="pp-table pp-awards">
        <colgroup>
          <col style={{ width: "12%" }} />
          <col style={{ width: "25%" }} />
          <col style={{ width: "41%" }} />
          <col style={{ width: "22%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>연월</th>
            <th>수상</th>
            <th>프로젝트와 맡은 일</th>
            <th>기술</th>
          </tr>
        </thead>
        <tbody>
          {u.awards.map(award => (
            <tr key={award.date + award.prize}>
              <td className="pp-when">{award.date}</td>
              <td>
                <b>{award.prize}</b>
                <small>{award.event}</small>
              </td>
              <td>
                <b>{award.title}</b>
                <small>{award.role}</small>
              </td>
              <td className="pp-tech">
                <T>{award.tech}</T>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="pp-h2">그 밖의 프로젝트</h2>
      <table className="pp-table pp-others">
        <colgroup>
          <col style={{ width: "12%" }} />
          <col style={{ width: "66%" }} />
          <col style={{ width: "22%" }} />
        </colgroup>
        <thead>
          <tr>
            <th>연도</th>
            <th>프로젝트와 내용</th>
            <th>기술</th>
          </tr>
        </thead>
        <tbody>
          {u.others
            .filter(item => !shown.has(item.slug))
            .map(item => (
              <tr key={item.title}>
                <td className="pp-when">{item.when}</td>
                <td>
                  <b>{item.title}</b>
                  <small>{item.text}</small>
                </td>
                <td className="pp-tech">
                  <T>{item.tech}</T>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </Sheet>
  );
}

function Records() {
  const src = useSource();
  const rec = src.print.records;
  const items = useContext(ItemsContext);
  const { pageOf } = usePages();
  const papers = rec.papers.flatMap(item => {
    const paper = publications(src).find(entry => entry.id === item.id);
    return paper ? [{ ...item, paper }] : [];
  });
  /** 논문 내용이 인쇄본의 프로젝트 쪽에 있으면 그 쪽 번호 */
  const pageFor = (slug: string) => {
    const n = items.findIndex(item => item.slug === slug) + 1;
    return n > 0 ? `${pad(pageOf(`project-${n}`))}쪽` : "";
  };
  const skillRows = Array.from({ length: Math.ceil(rec.skills.length / 2) }, (_, i) => rec.skills.slice(i * 2, i * 2 + 2));
  return (
    <Sheet id="records" section="논문, 경력, 학력, 기술" className="pp-records">
      <h1 className="pp-title">논문, 경력, 학력, 기술</h1>
      <h2 className="pp-h2">논문 (모두 제1저자)</h2>
      <table className="pp-table pp-papers">
        <tbody>
          {papers.map(({ paper, kind, project }) => (
            <tr key={paper.degree}>
              <td className="pp-when">
                {kind}
                <small>{paper.period}</small>
              </td>
              <td>
                <b>{paper.degree}</b>
                <small>
                  <T>{plain(paper.school).replace(/, 제1저자$/, "")}</T>
                  {doiOf(paper.links) && (
                    <>
                      , <span className="pp-nw">DOI {doiOf(paper.links)}</span>
                    </>
                  )}
                </small>
              </td>
              <td className="pp-ref">{pageFor(project)}</td>
            </tr>
          ))}
          <tr>
            <td className="pp-when">
              {rec.thesis.kind}
              <small>{rec.thesis.period}</small>
            </td>
            <td>
              <b>{rec.thesis.title}</b>
              <small>
                <T>{rec.thesis.status}</T>
              </small>
            </td>
            <td className="pp-ref" />
          </tr>
        </tbody>
      </table>
      <div className="pp-two">
        <div>
          <h2 className="pp-h2">경력</h2>
          <table className="pp-table pp-compact">
            <tbody>
              {careers(src).map(row => (
                <tr key={row.role + row.period}>
                  <td className="pp-when">
                    <T>{row.period}</T>
                  </td>
                  <td>
                    <b>{row.org}</b>
                    <small>{row.role}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="pp-h2">학력과 어학</h2>
          <table className="pp-table pp-compact">
            <tbody>
              {degrees(src).map(entry => {
                const expected = /졸업 예정/.test(entry.period);
                return (
                  <tr key={entry.degree}>
                    <td className="pp-when">
                      <T>{entry.period.replace(" — ", " ~ ").replace(/\s*졸업 예정/, "")}</T>
                    </td>
                    <td>
                      <b>
                        {entry.school} {entry.degree}
                      </b>
                      <small>
                        <T>
                          {[expected ? "졸업 예정" : "", entry.note.match(/[^,.]*복수전공/)?.[0].trim(), ...entry.bullets.filter(b => b.startsWith("학점"))]
                            .filter(Boolean)
                            .join(", ")}
                        </T>
                      </small>
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td className="pp-when">어학</td>
                <td>
                  <b>{rec.language}</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <h2 className="pp-h2">기술</h2>
      <table className="pp-table pp-compact pp-skills">
        <tbody>
          {skillRows.map(row => (
            <tr key={row.map(group => group.label).join()}>
              {row.map(group => (
                <Fragment key={group.label}>
                  <td className="pp-skill-label">
                    <b>{group.label}</b>
                  </td>
                  <td className="pp-tech">
                    <T>{group.items.join(", ")}</T>
                  </td>
                </Fragment>
              ))}
              {row.length < 2 && <td colSpan={2} />}
            </tr>
          ))}
        </tbody>
      </table>
      {!src.blind && (
        <div className="pp-repos-wrap">
          <div>
            <h2 className="pp-h2">공개 저장소 (github.com/NAMUORI00)</h2>
            <ul className="pp-repos">
              {rec.repos.map(repo => (
                <li key={repo.name}>
                  <span className="pp-url">{repo.name}</span>
                  <span>{repo.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="pp-qrs">
            <figure>
              <img src="/print/qr-github.svg" alt="GitHub QR 코드" />
              <figcaption>GitHub</figcaption>
            </figure>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export default function PrintPortfolio() {
  const handoff = useMemo(() => readHandoff(), []);
  const search = useSearch();
  const blind = isBlindRequest(search, handoff);
  const src = printSource(blind);
  const items: PrintItem[] = useMemo(() => printItems(handoff?.projects, src), [handoff, src]);
  const list = useMemo(() => sheets(items, src), [items, src]);
  const introduction = sourceText(handoff?.introduction ?? submissionIntroduction, src);
  // 블라인드 판은 PDF 제목에도 이름을 쓰지 않습니다.
  useEffect(() => {
    if (!blind) return;
    const previous = document.title;
    document.title = BLIND_TITLE;
    return () => {
      document.title = previous;
    };
  }, [blind]);
  return (
    <SourceContext.Provider value={src}>
    <SheetsContext.Provider value={list}>
      <IntroContext.Provider value={introduction}>
        <ItemsContext.Provider value={items}>
          <div className="pp-root">
            <div className="pp-toolbar">
              <div>
                <b>디자인 포트폴리오 인쇄본{blind ? ", 블라인드 판" : ""}</b>
                <span>
                  A4 {list.length}쪽. {handoff ? "제출용 편집기에서 고른 프로젝트 순서와 소개 문구를 따릅니다." : "기본 구성입니다."} 인쇄
                  창에서 PDF로 저장, 여백 없음, 배경 그래픽 켬으로 저장하면 인터넷 없이도 볼 수 있습니다.
                </span>
              </div>
              <div className="pp-toolbar-actions">
                <Link href={blind ? "/print?blind=0" : "/print?blind=1"}>{blind ? "일반 판으로 보기" : "블라인드 판으로 보기"}</Link>
                <Link href="/insights">제출용 편집기에서 구성 바꾸기</Link>
                <Link href="/">사이트로 돌아가기</Link>
                <button type="button" onClick={() => window.print()}>
                  PDF로 저장
                </button>
              </div>
            </div>
            <main className="pp-pages">
              <Cover />
              <About />
              <Research />
              {items.map((item, index) =>
                item.kind === "curated" ? (
                  <ProjectSheet key={item.slug} project={item.project} index={index} />
                ) : (
                  <GenericProjectSheet key={item.slug} project={item.project} index={index} />
                )
              )}
              <Engineering />
              <Undergraduate />
              <Records />
            </main>
          </div>
        </ItemsContext.Provider>
      </IntroContext.Provider>
    </SheetsContext.Provider>
    </SourceContext.Provider>
  );
}
