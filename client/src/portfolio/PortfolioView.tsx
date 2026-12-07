/*
 * 포트폴리오 보기 (/portfolio).
 * 인쇄본(/print)과 같은 콘텐츠를 웹에서 한 화면으로 읽는 보기입니다. 홈의 지식 지도와 프로젝트 목록을 대신하지 않고,
 * 대표 연구를 문제, 접근, 구조, 결과 순으로 읽은 뒤 홈의 설계 보기와 전체 프로젝트로 이어지게 합니다.
 * 콘텐츠는 content/print.json과 사이트 콘텐츠에서 오고(portfolio/model.ts), 이 파일에는 화면 구성만 둡니다.
 */
import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import printEnglish from "@content/i18n/print.en.json";
import { englishTranslations, portfolioContent } from "@/content";
import { DARK, LIGHT } from "@/content/theme";
import { LazyBoundary } from "@/components/LazyBoundary";
import { ProjectDialog } from "@/components/ProjectDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { localizePortfolioContent } from "@/lib/i18nContent";
import { shortUrl } from "@/print/printModel";
import { portfolioCopy, type PortfolioCopy } from "./copy";
import { ExampleTable, FlowFigure } from "./FlowFigure";
import { buildPortfolioView, translateView, type CaseView, type PortfolioViewModel, type PrintDictionary } from "./model";
import "./portfolio.css";

// 홈의 프로젝트 "넓게 보기"와 같은 설계 화면입니다. 누를 때만 불러옵니다.
const ProjectInsightPanel = lazy(() => import("@/components/capabilities/ProjectInsightPanel"));

const koreanView = buildPortfolioView();
const dictionary = printEnglish as PrintDictionary;
const pad = (n: number) => String(n).padStart(2, "0");

const SECTION_IDS = ["about", "overview", "cases", "engineering", "records", "skills"] as const;

function SectionHead({ no, id, title, children }: { no: number; id: string; title: string; children?: ReactNode }) {
  return (
    <div className="pv-sec-head">
      <div>
        <div className="pv-sec-no">{pad(no)}</div>
        <h2 id={`${id}-title`}>{title}</h2>
      </div>
      {children ? <div className="pv-sec-lead">{children}</div> : <div />}
    </div>
  );
}

function Overview({ view, copy, figureNo }: { view: PortfolioViewModel["overview"]; copy: PortfolioCopy; figureNo: number }) {
  // 질문, 입력과 모듈(줄마다), 실행 순서를 한 격자에 둡니다. 줄 수는 콘텐츠의 lanes 수를 따릅니다.
  return (
    <figure className="pv-figure">
      <div className="pv-sys" style={{ "--pv-lanes": view.lanes.length } as CSSProperties}>
        <div className="pv-sys-q">
          <b>{view.question.title}</b>
          <span>{view.question.text}</span>
        </div>
        <span className="pv-down pv-sys-qdown" aria-hidden="true" />
        <div className="pv-sys-h is-in">{copy.inputs}</div>
        <div className="pv-sys-h is-mod">{copy.modules}</div>
        {view.lanes.map((lane, k) => (
          <Fragment key={lane.module.slug}>
            <div className="pv-sys-box is-in" style={{ gridRow: k + 4 }}>
              <b>{lane.input.title}</b>
              <span>{lane.input.text}</span>
            </div>
            <span className="pv-arrow pv-sys-arrow" style={{ gridRow: k + 4 }} aria-hidden="true" />
            <div className="pv-sys-box is-mod" style={{ gridRow: k + 4 }}>
              <b>{lane.module.caseNo > 0 ? <a href={`#case-${lane.module.slug}`}>{lane.module.title}</a> : lane.module.title}</b>
              <span>{lane.module.text}</span>
              <em>{[lane.module.caseNo > 0 ? copy.caseNo(lane.module.caseNo) : "", lane.module.status].filter(Boolean).join(", ")}</em>
            </div>
          </Fragment>
        ))}
        <span className="pv-arrow pv-sys-join" aria-hidden="true" />
        <div className="pv-sys-h is-out">{copy.execution}</div>
        <div className="pv-sys-out">
          {view.outputs.map((item, k) => (
            <Fragment key={item.title}>
              {k > 0 && <span className="pv-down" aria-hidden="true" />}
              <div className={`pv-sys-box${k === 1 ? " is-gate" : ""}`}>
                <b>{item.title}</b>
                <span>{item.text}</span>
              </div>
            </Fragment>
          ))}
        </div>
      </div>
      <figcaption>
        <b>{copy.figure(figureNo)}</b>
        {view.caption}
      </figcaption>
    </figure>
  );
}

function Results({ item, copy, no }: { item: CaseView; copy: PortfolioCopy; no: number }) {
  // 모든 행의 비교 기준이 비어 있으면(표 제목이 기준을 말함) 비교 기준 칸을 두지 않습니다. 인쇄본과 같은 규칙입니다.
  const baselines = item.results.some(row => row.baseline);
  return (
    <table className="pv-table pv-results">
      <caption>
        <b>{copy.table(no)}</b>
        {item.resultsTitle || copy.results}
      </caption>
      <thead>
        <tr>
          <th scope="col">{copy.metric}</th>
          {baselines && <th scope="col">{copy.baseline}</th>}
          <th scope="col" className="pv-num">
            {copy.before}
          </th>
          <th scope="col" className="pv-num">
            {copy.after}
          </th>
        </tr>
      </thead>
      <tbody>
        {item.results.map(row => (
          <tr key={row.metric}>
            <td className="pv-metric">{row.metric}</td>
            {baselines && <td>{row.baseline}</td>}
            <td className="pv-num">{row.before ?? ""}</td>
            <td className="pv-num pv-after">{row.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Meta({ period, role, tags, copy }: { period?: string; role?: string; tags: string[]; copy: PortfolioCopy }) {
  return (
    <dl className="pv-meta-list">
      {period && (
        <>
          <dt>{copy.period}</dt>
          <dd>{period}</dd>
        </>
      )}
      {role && (
        <>
          <dt>{copy.role}</dt>
          <dd>{role}</dd>
        </>
      )}
      {tags.length > 0 && (
        <>
          <dt>{copy.stack}</dt>
          <dd className="pv-tech">{tags.join(", ")}</dd>
        </>
      )}
    </dl>
  );
}

export default function PortfolioView() {
  const { locale, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const T = theme === "dark" ? DARK : LIGHT;
  const copy = portfolioCopy(locale);
  const view = useMemo(() => (locale === "en" ? translateView(koreanView, dictionary) : koreanView), [locale]);
  // 설계 보기는 홈과 같은 사이트 콘텐츠(영어 전환 포함)를 씁니다.
  const content = useMemo(() => localizePortfolioContent(portfolioContent, englishTranslations, locale), [locale]);
  const [designSlug, setDesignSlug] = useState<string | null>(null);
  const designTrigger = useRef<HTMLButtonElement | null>(null);
  const designProject = designSlug ? (content.projects.find(project => project.slug === designSlug) ?? null) : null;

  useEffect(() => {
    const previous = document.title;
    document.title = locale === "en" ? `${view.hero.name} Portfolio` : portfolioContent.site.title;
    return () => {
      document.title = previous;
    };
  }, [locale, view.hero.name]);

  const openDesign = (slug: string, trigger: HTMLButtonElement) => {
    designTrigger.current = trigger;
    setDesignSlug(slug);
  };

  const vars = {
    "--pv-paper": T.bg,
    "--pv-surface": T.surface,
    "--pv-ink": T.text,
    "--pv-text": T.sub,
    "--pv-muted": T.muted,
    "--pv-rule": T.border,
    "--pv-accent": T.green,
    "--pv-accent-soft": T.greenBg,
    // 사이트 색 토큰에 없는 보조 색: 상자 테두리, 화살표, 링크 밑줄, 전환 경로 표시
    "--pv-rule-strong": theme === "dark" ? "#4a544b" : "#c6cec9",
    "--pv-line": theme === "dark" ? "#7f8a80" : "#8a948e",
    "--pv-link-rule": theme === "dark" ? "#3f6b55" : "#b9cbc0",
    "--pv-on-accent": theme === "dark" ? T.bg : "#ffffff",
    "--pv-warm": theme === "dark" ? "#d9a86c" : "#8a5a2b",
    colorScheme: theme,
  } as CSSProperties;

  let figureNo = 1;
  const engineeringTitle = view.engineering.title;

  return (
    <div className="pv-root" style={vars} lang={locale}>
      <header className="pv-top">
        <div className="pv-wrap">
          <a className="pv-top-name" href="#top">
            {view.hero.name}
          </a>
          <nav aria-label={copy.sections}>
            {SECTION_IDS.map(id => (
              <a key={id} href={`#${id}`}>
                {copy.navShort[id]}
              </a>
            ))}
          </nav>
          <div className="pv-tools">
            <button type="button" onClick={toggleLocale} aria-label={copy.languageLabel}>
              {locale === "en" ? copy.toKorean : copy.toEnglish}
            </button>
            <button type="button" onClick={toggleTheme}>
              {theme === "dark" ? copy.light : copy.dark}
            </button>
            <Link href="/" aria-label={copy.home}>
              <span className="pv-long">{copy.home}</span>
              <span className="pv-short">{copy.homeShort}</span>
            </Link>
            <Link href="/print" className="pv-pdf" aria-label={copy.pdf}>
              <span className="pv-long">{copy.pdf}</span>
              <span className="pv-short">{copy.pdfShort}</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="pv-hero" aria-label={view.hero.name}>
          <div className="pv-wrap pv-hero-grid">
            <div>
              <p className="pv-eyebrow">{view.hero.affiliation}</p>
              <h1>
                {view.hero.name}
                {locale !== "en" && <small>{view.hero.romanizedName}</small>}
              </h1>
              <p className="pv-role">{view.hero.role}</p>
              <p className="pv-lead">{view.hero.lead}</p>
              <div className="pv-contact">
                <span className="pv-status">{view.hero.status}</span>
                {view.hero.contacts.map(contact => (
                  <a key={contact.id} href={contact.href} {...(/^https?:/.test(contact.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                    {contact.label}
                  </a>
                ))}
              </div>
            </div>
            <dl className="pv-facts">
              {view.hero.facts.map(fact => (
                <div className="pv-fact" key={fact.label}>
                  <dt>
                    <b>{fact.label}</b>
                    <span>{fact.note}</span>
                  </dt>
                  <dd className="pv-fact-v">
                    {fact.value}
                    <span>{fact.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="pv-sec" id="about" aria-labelledby="about-title">
          <div className="pv-wrap">
            <div className="pv-about">
              <div>
                <div className="pv-sec-no">01</div>
                <h2 id="about-title">{copy.nav.about}</h2>
              </div>
              <div className="pv-about-body">
                <p className="pv-about-lead">{view.about.lead}</p>
                {view.about.paragraphs.map(paragraph => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                <h3 className="pv-sub">{copy.ways}</h3>
                <div className="pv-ways">
                  {view.about.principles.map(item => (
                    <div key={item.title}>
                      <b>{item.title}</b>
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="pv-sec" id="overview" aria-labelledby="overview-title">
          <div className="pv-wrap">
            <SectionHead no={2} id="overview" title={view.overview.title}>
              <p>{view.overview.lead}</p>
            </SectionHead>
            <Overview view={view.overview} copy={copy} figureNo={figureNo++} />
          </div>
        </section>

        <section className="pv-sec" id="cases" aria-labelledby="cases-title">
          <div className="pv-wrap">
            <SectionHead no={3} id="cases" title={copy.nav.cases}>
              <p>{copy.casesLead}</p>
            </SectionHead>
            {view.cases.map((item, index) => (
              <article className="pv-case" id={`case-${item.slug}`} key={item.slug} aria-labelledby={`case-${item.slug}-title`}>
                <aside className="pv-meta">
                  <div className="pv-case-no" aria-hidden="true">
                    {pad(index + 1)}
                  </div>
                  <Meta period={item.period} role={item.role} tags={item.tags} copy={copy} />
                </aside>
                <div className="pv-case-body">
                  <h3 id={`case-${item.slug}-title`}>{item.title}</h3>
                  <p className="pv-case-status">{item.status}</p>
                  <p className="pv-summary">{item.summary}</p>
                  <div className="pv-pa">
                    <div>
                      <h4>{copy.problem}</h4>
                      <p>{item.problem}</p>
                    </div>
                    <div>
                      <h4>{copy.approach}</h4>
                      <p>{item.approach}</p>
                    </div>
                  </div>
                  <figure className="pv-figure">
                    <FlowFigure figure={item.figure} copy={copy} />
                    {item.figure.example && <ExampleTable example={item.figure.example} copy={copy} />}
                    <figcaption>
                      <b>{copy.figure(figureNo++)}</b>
                      {item.figure.caption}
                    </figcaption>
                  </figure>
                  <Results item={item} copy={copy} no={index + 1} />
                  {item.evaluation.length > 0 && (
                    <table className="pv-table pv-plain">
                      <caption>{copy.evaluation}</caption>
                      <tbody>
                        {item.evaluation.map(row => (
                          <tr key={row.title}>
                            <th scope="row">{row.title}</th>
                            <td>{row.text}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {item.checks.length > 0 && (
                    <table className="pv-table pv-plain">
                      <caption>{copy.checks}</caption>
                      <thead>
                        <tr>
                          <th scope="col">{copy.checkKind}</th>
                          <th scope="col">{copy.checkEnv}</th>
                          <th scope="col">{copy.checkText}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.checks.map(row => (
                          <tr key={row.title}>
                            <th scope="row">{row.title}</th>
                            <td>{row.env}</td>
                            <td>{row.text}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {(item.scope || item.paper) && (
                    <dl className="pv-notes">
                      {item.scope && (
                        <>
                          <dt>{copy.scope}</dt>
                          <dd>{item.scope}</dd>
                        </>
                      )}
                      {item.paper && (
                        <>
                          <dt>{copy.paper}</dt>
                          <dd>{item.paper}</dd>
                        </>
                      )}
                    </dl>
                  )}
                  <div className="pv-links">
                    {item.hasDesign && (
                      <button type="button" onClick={event => openDesign(item.slug, event.currentTarget)}>
                        {copy.design}
                      </button>
                    )}
                    {item.repo ? (
                      <a href={item.repo} target="_blank" rel="noopener noreferrer">
                        {copy.code} ({shortUrl(item.repo).replace(/^github\.com\/[^/]+\//, "")})
                      </a>
                    ) : (
                      item.privateRepo && <span>{copy.privateRepo}</span>
                    )}
                    {item.doi && (
                      <a href={item.doi} target="_blank" rel="noopener noreferrer">
                        {copy.doi}
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
            <p className="pv-aside-link">
              <Link href="/#projects">{copy.allProjects(view.projectCount)}</Link>
            </p>
          </div>
        </section>

        <section className="pv-sec" id="engineering" aria-labelledby="engineering-title">
          <div className="pv-wrap">
            <SectionHead no={4} id="engineering" title={copy.nav.engineering}>
              <p>{engineeringTitle}</p>
            </SectionHead>
            <div className="pv-list">
              {view.engineering.items.map(item => (
                <article className="pv-item" key={item.slug} id={`eng-${item.slug}`}>
                  <aside className="pv-meta">
                    <p className="pv-when">{item.meta}</p>
                    {item.figure && <Meta role={item.role} tags={item.tags} copy={copy} />}
                  </aside>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                    {item.steps.length > 0 && (
                      <ol className="pv-steps">
                        {item.steps.map(step => (
                          <li key={step}>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                    {item.figure && (
                      <figure className="pv-figure">
                        <FlowFigure figure={item.figure} copy={copy} />
                        <figcaption>
                          <b>{copy.figure(figureNo++)}</b>
                          {item.figure.caption}
                        </figcaption>
                      </figure>
                    )}
                    {(item.repo || (item.figure && item.hasDesign)) && (
                      <div className="pv-links">
                        {item.figure && item.hasDesign && (
                          <button type="button" onClick={event => openDesign(item.slug, event.currentTarget)}>
                            {copy.design}
                          </button>
                        )}
                        {item.repo && (
                          <a href={item.repo} target="_blank" rel="noopener noreferrer">
                            {copy.code} ({shortUrl(item.repo).replace(/^github\.com\/[^/]+\//, "")})
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="pv-sec" id="records" aria-labelledby="records-title">
          <div className="pv-wrap">
            <SectionHead no={5} id="records" title={copy.nav.records} />
            <h3 className="pv-sub">{copy.papers}</h3>
            {/* 좁은 화면에서는 한 건씩 쌓아 보이므로(portfolio.css 의 .pv-stack) 표의 역할을 적어 둡니다. */}
            <table className="pv-table pv-rec pv-stack pv-papers" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" style={{ width: "15%" }}>
                    {copy.paperKind}
                  </th>
                  <th role="columnheader" scope="col">
                    {copy.paperTitle}
                  </th>
                  <th role="columnheader" scope="col" style={{ width: "11%" }}>
                    {copy.paperDate}
                  </th>
                  <th role="columnheader" scope="col" style={{ width: "12%" }}>
                    {copy.paperCase}
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {view.records.papers.map(paper => (
                  <tr role="row" key={paper.title}>
                    <td role="cell">
                      <b>{paper.kind}</b>
                    </td>
                    <td role="cell">
                      <b>{paper.title}</b>
                      <small>
                        {paper.venue}
                        {paper.doiHref && (
                          <>
                            ,{" "}
                            <a href={paper.doiHref} target="_blank" rel="noopener noreferrer">
                              DOI {paper.doi}
                            </a>
                          </>
                        )}
                      </small>
                    </td>
                    <td role="cell" className="pv-when">
                      {paper.period}
                    </td>
                    <td role="cell">
                      {paper.caseNo > 0 && (
                        <>
                          <span className="pv-cell-label">{copy.paperCase} </span>
                          <a href={`#case-${view.cases[paper.caseNo - 1]?.slug ?? ""}`}>{pad(paper.caseNo)}</a>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pv-two">
              <div>
                <h3 className="pv-sub">{copy.careers}</h3>
                <table className="pv-table pv-rec">
                  <tbody>
                    {view.records.careers.map(row => (
                      <tr key={row.role + row.period}>
                        <td className="pv-when">{row.period}</td>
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
                <h3 className="pv-sub">{copy.degrees}</h3>
                <table className="pv-table pv-rec">
                  <tbody>
                    {view.records.degrees.map(row => (
                      <tr key={row.title}>
                        <td className="pv-when">{row.period}</td>
                        <td>
                          <b>{row.title}</b>
                          {row.detail.length > 0 && <small>{row.detail.join(", ")}</small>}
                        </td>
                      </tr>
                    ))}
                    {view.records.language && (
                      <tr>
                        <td className="pv-when">{copy.language}</td>
                        <td>
                          <b>{view.records.language}</b>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <h3 className="pv-sub">{view.records.awardsTitle}</h3>
            <p className="pv-sub-lead">{view.records.awardsLead}</p>
            <table className="pv-table pv-rec pv-stack pv-awards" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col" style={{ width: "11%" }}>
                    {copy.awardDate}
                  </th>
                  <th role="columnheader" scope="col" style={{ width: "24%" }}>
                    {copy.awardPrize}
                  </th>
                  <th role="columnheader" scope="col">
                    {copy.awardProject}
                  </th>
                  <th role="columnheader" scope="col" style={{ width: "21%" }}>
                    {copy.awardTech}
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {view.records.awards.map(award => (
                  <tr role="row" key={award.date + award.prize}>
                    <td role="cell" className="pv-when">
                      {award.date}
                    </td>
                    <td role="cell">
                      <b>{award.prize}</b>
                      <small>{award.event}</small>
                    </td>
                    <td role="cell">
                      <b>{award.title}</b>
                      <small>{award.role}</small>
                    </td>
                    <td role="cell" className="pv-tech">
                      {award.tech}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pv-sec" id="skills" aria-labelledby="skills-title">
          <div className="pv-wrap">
            <SectionHead no={6} id="skills" title={copy.nav.skills} />
            <dl className="pv-skills">
              {view.skills.map(group => (
                <div key={group.label}>
                  <dt>{group.label}</dt>
                  <dd>{group.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
            <p className="pv-aside-link">
              {copy.knowledgeMap} <Link href="/">{copy.knowledgeMapLink}</Link>
            </p>
          </div>
        </section>
      </main>

      <footer className="pv-footer">
        <div className="pv-wrap">
          <span>{[view.hero.name, ...view.hero.contacts.map(contact => contact.label)].join(", ")}</span>
          <span className="pv-footer-links">
            <Link href="/print">{copy.printNormal}</Link>
            <Link href="/print?blind=1">{copy.printBlind}</Link>
            <Link href="/insights">{copy.submission}</Link>
            <a href="#top">{copy.top}</a>
          </span>
        </div>
      </footer>

      {designProject && (
        <ProjectDialog title={designProject.name} T={T} locale={locale} onClose={() => setDesignSlug(null)} triggerRef={designTrigger}>
          <div className="pv-design" role="region" aria-label={designProject.name}>
            <LazyBoundary fallback={<p role="alert">{copy.designFailed}</p>}>
              <Suspense fallback={<p role="status">{copy.designLoading}</p>}>
                <ProjectInsightPanel project={designProject} T={T} locale={locale} wideMode />
              </Suspense>
            </LazyBoundary>
          </div>
        </ProjectDialog>
      )}
    </div>
  );
}
