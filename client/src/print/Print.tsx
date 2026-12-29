/* A4 인쇄본(/print). 포트폴리오 PDF 는 이 화면에서 만듭니다. ?blind=1 을 붙이면 개인 정보를 뺀 판이 나옵니다. */
import { useEffect, type ReactNode } from "react";
import { ChartView } from "@/site/charts";
import { getContent } from "@/site/content";
import { COPY } from "@/site/copy";
import { ProjectExtra, ProjectFigure, ProjectFlow } from "@/site/figures";
import { HIGHLIGHT_ICON, Lines, ProjectMeta, ResultList, SKILL_ICON, SystemList } from "@/site/Home";
import { ResultTable } from "@/site/ProjectPage";
import type { Portfolio, Project } from "@/site/schema";
import { TechList } from "@/site/TechIcon";
import { blindContent } from "./blind";
import "./print.css";

const t = COPY.ko;
const address = (href: string) => href.replace(/^https:\/\/doi\.org\//, "DOI ").replace(/^(?:https?:\/\/|mailto:)/, "").replace(/\/$/, "");

function Address({ href }: { href: string }) {
  return <a href={href}>{address(href)}</a>;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="block">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Row({ side, tag, children }: { side: string; tag?: string; children: ReactNode }) {
  return (
    <li>
      <p className="row-side">
        {side}
        {tag && <span>{tag}</span>}
      </p>
      <div>{children}</div>
    </li>
  );
}

function Summary({ content, blind, pageOf }: { content: Portfolio; blind: boolean; pageOf: (slug: string) => number }) {
  const { profile, highlights, skills, projects } = content;
  return (
    <>
      <header className="cover">
        <div>
          <h1>{profile.name || t.portfolio}</h1>
          <p>
            {profile.role}, {profile.status}
          </p>
        </div>
        <ul>
          {profile.contacts.map(contact => (
            <li key={contact.type}>
              <Address href={contact.href} />
            </li>
          ))}
          {content.site.url && (
            <li>
              <Address href={content.site.url} />
            </li>
          )}
        </ul>
      </header>
      <div className="cover-field">
        <h2>{profile.field}</h2>
        {profile.intro.map(line => (
          <p key={line}>{line}</p>
        ))}
        {blind && <p className="cover-notice">{t.blindNotice}</p>}
      </div>
      <Block title={t.nav.intro}>
        <ul className="highlights">
          {highlights.map(item => {
            const Icon = HIGHLIGHT_ICON[item.icon];
            return (
              <li key={item.label}>
                <Icon size={19} strokeWidth={1.6} aria-hidden="true" />
                <strong>{item.value}</strong>
                <b>{item.label}</b>
                <span>{item.note}</span>
              </li>
            );
          })}
        </ul>
      </Block>
      <Block title={t.nav.skills}>
        <ul className="rows skills">
          {skills.map(group => {
            const Icon = SKILL_ICON[group.icon];
            return (
              <li key={group.label}>
                <h3>
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                  {group.label}
                </h3>
                <div>
                  <TechList ids={group.items} size={12} />
                  <Lines items={group.work} />
                </div>
              </li>
            );
          })}
        </ul>
      </Block>
      <Block title={t.nav.projects}>
        <ol className="index">
          {projects.map(project => (
            <li key={project.slug}>
              <a href={`#${project.slug}`}>
                <strong>{project.name}</strong>
                <span>{project.kind}</span>
                <b>{t.page(pageOf(project.slug))}</b>
              </a>
            </li>
          ))}
        </ol>
      </Block>
    </>
  );
}

function Records({ content }: { content: Portfolio }) {
  return (
    <>
      <Block title={t.nav.careers}>
        <ul className="rows">
          {content.careers.map(career => (
            <Row key={career.period} side={career.period}>
              <h3>
                {career.org}, {career.role}
              </h3>
              <Lines items={career.items} />
            </Row>
          ))}
        </ul>
      </Block>
      <Block title={t.nav.papers}>
        <ul className="rows">
          {content.papers.map(paper => (
            <Row key={paper.title} side={paper.date} tag={paper.grade}>
              <h3>{paper.title}</h3>
              <p>
                {paper.venue}, {paper.role}
                {paper.doi && (
                  <>
                    , <Address href={`https://doi.org/${paper.doi}`} />
                  </>
                )}
              </p>
            </Row>
          ))}
          {content.patents.map(patent => (
            <Row key={patent.title} side={patent.status} tag={t.patent}>
              <h3>{patent.title}</h3>
              <p>{patent.note}</p>
            </Row>
          ))}
        </ul>
      </Block>
      <Block title={t.nav.grants}>
        <ul className="rows">
          {content.grants.map(group => (
            <Row key={group.kind} side={group.kind} tag={t.cases(group.items.length)}>
              <p>{group.work}</p>
              <ul className="grants">
                {group.items.map(item => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{item.org}</span>
                    <span>{item.period}</span>
                  </li>
                ))}
              </ul>
            </Row>
          ))}
        </ul>
      </Block>
      <Block title={t.nav.education}>
        <ul className="rows">
          {content.education.map(item => (
            <Row key={item.period} side={item.period}>
              <h3>{item.org}</h3>
              <p>
                {item.degree}, {item.note}
              </p>
            </Row>
          ))}
          {content.languages.map(item => (
            <Row key={item.name} side={item.date}>
              <h3>
                {item.name} {item.level}
              </h3>
            </Row>
          ))}
        </ul>
      </Block>
    </>
  );
}

function Header({ project }: { project: Project }) {
  return (
    <header>
      <h1>{project.name}</h1>
      {project.links.length > 0 && (
        <ul className="sheet-links">
          {project.links.map(link => (
            <li key={link.href}>
              {t.links[link.kind]} <Address href={link.href} />
            </li>
          ))}
        </ul>
      )}
      <p className="project-summary">{project.summary}</p>
      <ProjectMeta project={project} />
      <TechList ids={project.stack} size={12} />
    </header>
  );
}

function Top({ project }: { project: Project }) {
  return (
    <div className="sheet-top">
      <ProjectFigure id={project.figure} locale="ko" eager sizes="1200px" />
      <div>
        <h2>{t.problem}</h2>
        <p>{project.detail.problem}</p>
        <h2>{t.system}</h2>
        <SystemList project={project} />
      </div>
    </div>
  );
}

function Solution({ project }: { project: Project }) {
  const { steps } = project.detail;
  return (
    <Block title={t.solution}>
      <ProjectFlow id={project.figure} locale="ko" plain />
      <ol className={`columns columns-${steps.length}`}>
        {steps.map(step => (
          <li key={step.title}>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </Block>
  );
}

/** 결과 요약과 근거. 근거가 되는 그래프나 표는 오른쪽에 둡니다. */
function Result({ project }: { project: Project }) {
  const { charts, table } = project.detail;
  return (
    <Block title={t.result}>
      <div className={charts.length > 0 || table ? "result-beside" : undefined}>
        <ResultList project={project} />
        {charts.length > 0 ? (
          <div className="evidence">
            {charts.map(chart => (
              <ChartView key={chart.title} chart={chart} />
            ))}
          </div>
        ) : (
          table && <ResultTable table={table} />
        )}
      </div>
    </Block>
  );
}

function Decisions({ project }: { project: Project }) {
  const { decisions } = project.detail;
  if (decisions.length === 0) return null;
  return (
    <Block title={t.decisions}>
      <ul className={`columns columns-${decisions.length}`}>
        {decisions.map(item => (
          <li key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Conditions({ project }: { project: Project }) {
  return (
    <Block title={t.conditions}>
      <div className="conditions">
        <Lines items={project.detail.conditions} />
      </div>
    </Block>
  );
}

/** 프로젝트 하나를 한 쪽에 담습니다. 그래프와 검증 표가 모두 있는 프로젝트는 화면과 표를 다음 쪽에 둡니다. */
function projectSheets(project: Project): ReactNode[] {
  const { charts, table } = project.detail;
  if (charts.length > 0 && table)
    return [
      <article className="project-sheet" id={project.slug}>
        <Header project={project} />
        <Top project={project} />
        <Solution project={project} />
        <Result project={project} />
        <Decisions project={project} />
      </article>,
      <article className="project-sheet">
        <h2 className="sheet-continued">{project.name}</h2>
        <ProjectExtra id={project.figure} locale="ko" eager sizes="2160px" />
        <Block title={table.title}>
          <ResultTable table={table} plain />
        </Block>
        <Conditions project={project} />
      </article>,
    ];
  return [
    <article className="project-sheet" id={project.slug}>
      <Header project={project} />
      <Top project={project} />
      <Solution project={project} />
      <Result project={project} />
      <Decisions project={project} />
      <Conditions project={project} />
    </article>,
  ];
}

function AwardsAndOthers({ content }: { content: Portfolio }) {
  return (
    <>
      <Block title={t.nav.awards}>
        <ul className="rows">
          {content.awards.map(item => (
            <Row key={item.date + item.name} side={item.date} tag={item.prize}>
              <h3>{item.name}</h3>
              <p>{item.summary}</p>
              <p className="row-note">
                {item.event}, {item.role}
              </p>
            </Row>
          ))}
        </ul>
      </Block>
      <Block title={t.nav.others}>
        <ul className="rows">
          {content.others.map(item => (
            <Row key={item.name} side={item.period} tag={item.kind}>
              <h3>{item.name}</h3>
              <p>{item.summary}</p>
              {item.href && (
                <p className="row-note">
                  <Address href={item.href} />
                </p>
              )}
            </Row>
          ))}
        </ul>
      </Block>
    </>
  );
}

export default function Print() {
  const blind = new URLSearchParams(window.location.search).get("blind") === "1";
  const content = blind ? blindContent(getContent("ko")) : getContent("ko");
  const title = blind ? t.portfolio : `${content.profile.name} ${t.portfolio}`;

  useEffect(() => {
    document.title = title;
    document.documentElement.lang = "ko";
    // 종이에는 밝은 색만 씁니다.
    const root = document.documentElement;
    const dark = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => {
      root.classList.toggle("dark", dark);
    };
  }, [title]);

  const pageOf = (slug: string) => pages.findIndex(page => page.key === slug) + 1;
  const pages: { key: string; body: ReactNode }[] = [
    { key: "summary", body: null },
    { key: "records", body: <Records content={content} /> },
    ...content.projects.flatMap(project =>
      projectSheets(project).map((body, index) => ({ key: index === 0 ? project.slug : `${project.slug}-${index + 1}`, body }))
    ),
    { key: "others", body: <AwardsAndOthers content={content} /> },
  ];
  pages[0].body = <Summary content={content} blind={blind} pageOf={pageOf} />;

  return (
    <main className="print-root">
      {pages.map((page, index) => (
        <section className="sheet" data-page={page.key} key={page.key}>
          <div className="sheet-body">{page.body}</div>
          <footer>
            <span>{title}</span>
            <span>
              {index + 1} / {pages.length}
            </span>
          </footer>
        </section>
      ))}
    </main>
  );
}
