import { ArrowLeft } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, Redirect } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChartView } from "./charts";
import { findProject, getContent } from "./content";
import { COPY } from "./copy";
import { ProjectExtra, ProjectFigure, ProjectFlow } from "./figures";
import { Lines, ProjectLinks, ResultList, SystemList } from "./Home";
import { Layout } from "./Layout";
import { usePageMetadata } from "./metadata";
import type { Project } from "./schema";
import { TechList } from "./TechIcon";

/** plain 은 제목을 바깥에 따로 둘 때 씁니다(인쇄본) */
export function ResultTable({ table, plain }: { table: NonNullable<Project["detail"]["table"]>; plain?: boolean }) {
  return (
    <figure className="table-figure">
      {!plain && <figcaption>{table.title}</figcaption>}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {table.columns.map(column => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, index) => (
              <tr key={row[0]} className={index === table.strongRow ? "is-strong" : undefined}>
                {row.map((cell, cellIndex) =>
                  cellIndex === 0 ? (
                    <th key={cell} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={cellIndex}>{cell}</td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="part">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

export default function ProjectPage({ slug }: { slug: string }) {
  const { locale } = useLanguage();
  const content = getContent(locale);
  const t = COPY[locale];
  const project = findProject(content, slug);
  usePageMetadata(locale, project && { title: project.name, description: project.summary });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!project) return <Redirect to="/" replace />;
  const { detail } = project;
  const index = content.projects.indexOf(project);
  const previous = content.projects[index - 1];
  const next = content.projects[index + 1];

  return (
    <Layout project={project.slug}>
      <a className="back" href={`/#${project.slug}`}>
        <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
        {t.back}
      </a>
      <article className="card project-page">
        <header>
          <h1>{project.name}</h1>
          <p className="project-summary">{project.summary}</p>
          <dl className="facts">
            <div>
              <dt>{t.kind}</dt>
              <dd>{project.kind}</dd>
            </div>
            <div>
              <dt>{t.period}</dt>
              <dd>{project.period}</dd>
            </div>
            <div>
              <dt>{t.role}</dt>
              <dd>{project.role}</dd>
            </div>
            <div>
              <dt>{t.relatedLinks}</dt>
              <dd className="project-links">
                <ProjectLinks project={project} t={t} />
              </dd>
            </div>
            <div className="is-wide">
              <dt>{t.stack}</dt>
              <dd>
                <TechList ids={project.stack} />
              </dd>
            </div>
          </dl>
        </header>
        <div className="project-cover">
          <ProjectFigure id={project.figure} locale={locale} eager />
        </div>
        <Part title={t.problem}>
          <p>{detail.problem}</p>
        </Part>
        <Part title={t.solution}>
          <ProjectFlow id={project.figure} locale={locale} />
          <ol className="titled">
            {detail.steps.map(step => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </Part>
        <Part title={t.system}>
          <SystemList project={project} />
          <ProjectExtra id={project.figure} locale={locale} />
        </Part>
        <Part title={t.result}>
          <ResultList project={project} />
          {detail.charts.length > 0 && (
            <div className="charts">
              {detail.charts.map(chart => (
                <ChartView key={chart.title} chart={chart} />
              ))}
            </div>
          )}
          {detail.table && <ResultTable table={detail.table} />}
        </Part>
        {detail.decisions.length > 0 && (
          <Part title={t.decisions}>
            <ul className="titled">
              {detail.decisions.map(item => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </li>
              ))}
            </ul>
          </Part>
        )}
        <Part title={t.conditions}>
          <Lines items={detail.conditions} />
        </Part>
      </article>
      <nav className="project-nav" aria-label={t.nav.projects}>
        {previous ? (
          <Link href={`/projects/${previous.slug}`}>
            <small>{t.previous}</small>
            {previous.name}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link className="is-next" href={`/projects/${next.slug}`}>
            <small>{t.next}</small>
            {next.name}
          </Link>
        )}
      </nav>
    </Layout>
  );
}
