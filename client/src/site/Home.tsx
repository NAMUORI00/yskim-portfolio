import {
  AppWindow,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bot,
  Boxes,
  Briefcase,
  ClipboardList,
  FileSearch,
  FileText,
  Server,
  Stamp,
  type LucideIcon,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { ChartView } from "./charts";
import { getContent, type Locale } from "./content";
import { COPY, type Copy } from "./copy";
import { ProjectFigure } from "./figures";
import { Layout, SECTIONS, type SectionId } from "./Layout";
import { usePageMetadata } from "./metadata";
import type { Portfolio, Project } from "./schema";
import { TechList } from "./TechIcon";
import { Phrases, Text } from "./Text";

const HIGHLIGHT_ICON: Record<Portfolio["highlights"][number]["icon"], LucideIcon> = {
  paper: FileText,
  patent: Stamp,
  grant: ClipboardList,
  server: Server,
  work: Briefcase,
  award: Award,
};

const SKILL_ICON: Record<Portfolio["skills"][number]["icon"], LucideIcon> = {
  search: FileSearch,
  agent: Bot,
  model: Boxes,
  server: Server,
  web: AppWindow,
};

export const doiHref = (doi: string) => `https://doi.org/${doi}`;

interface SectionProps {
  content: Portfolio;
  locale: Locale;
  t: Copy;
}

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="link" href={href} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={13} strokeWidth={2} aria-hidden="true" />
    </a>
  );
}

export function Lines({ items }: { items: string[] }) {
  return (
    <ul className="lines">
      {items.map(line => (
        <li key={line}>
          <Phrases>{line}</Phrases>
        </li>
      ))}
    </ul>
  );
}

/** 건수로 말하는 성과. 이름과 건수 옆에 무엇인지, 그 아래에 무슨 일을 했는지 적습니다. 인쇄본에서는 링크 없이 씁니다. */
export function Highlights({ items, size, linked }: { items: Portfolio["highlights"]; size: number; linked?: boolean }) {
  return (
    <ul className="highlights">
      {items.map(item => {
        const Icon = HIGHLIGHT_ICON[item.icon];
        const Row = linked ? "a" : "p";
        return (
          <li key={item.label}>
            <Row href={linked ? `#${item.to}` : undefined}>
              <Icon size={size} strokeWidth={1.8} aria-hidden="true" />
              <b>{item.label}</b>
              <strong>{item.value}</strong>
              <span>
                <Phrases>{item.note}</Phrases>
                <small>
                  <Phrases>{item.more}</Phrases>
                </small>
              </span>
            </Row>
          </li>
        );
      })}
    </ul>
  );
}

function Intro({ content, t }: SectionProps) {
  const { profile, highlights } = content;
  return (
    <section className="intro" id="intro">
      <h1>{profile.field}</h1>
      {profile.intro.map(line => (
        <p key={line}>{line}</p>
      ))}
      <h2 className="section-title">{t.nav.intro}</h2>
      <Highlights items={highlights} size={16} linked />
    </section>
  );
}

export function ProjectLinks({ project, t }: { project: Project; t: Copy }) {
  return (
    <>
      {project.links.map(link => (
        <External key={link.href} href={link.href}>
          {t.links[link.kind]}
        </External>
      ))}
    </>
  );
}

/** 이름과 설명을 짝지은 목록 */
export function NamedList({ items }: { items: Project["system"] }) {
  return (
    <dl className="system-list">
      {items.map(item => (
        <div key={item.name}>
          <dt>{item.name}</dt>
          <dd>
            <Phrases>{item.text}</Phrases>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 결과마다 비교 막대와 조건을 함께 둡니다. */
export function ResultList({ project }: { project: Project }) {
  return (
    <ul className="result-list">
      {project.result.map(item => (
        <li key={item.value}>
          <strong>
            <Phrases>{item.value}</Phrases>
          </strong>
          {item.chart && <ChartView chart={item.chart} />}
          <span>
            <Phrases>{item.note}</Phrases>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ProjectMeta({ project }: { project: Project }) {
  return (
    <ul className="project-meta">
      {[project.kind, project.period, project.role].map(item => (
        <li key={item}>
          <Phrases>{item}</Phrases>
        </li>
      ))}
    </ul>
  );
}

type ProjectRow = [label: string, body: ReactNode];

function ProjectRows({ rows }: { rows: ProjectRow[] }) {
  return (
    <dl className="project-rows">
      {rows.map(([label, body]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{body}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 넓은 화면에서는 그림 옆에 문제부터 구현까지 두고, 결과는 그 아래에 나란히 놓습니다. */
function ProjectCard({ project, locale, t, eager }: { project: Project; locale: Locale; t: Copy; eager: boolean }) {
  const work: ProjectRow[] = [
    [t.problem, <Lines items={project.problem} />],
    [t.solution, <Lines items={project.solution} />],
    [t.system, <NamedList items={project.system} />],
  ];
  if (project.scale) work.unshift([t.scale, <NamedList items={project.scale} />]);
  const outcome: ProjectRow[] = [
    [t.result, <ResultList project={project} />],
    [t.stack, <TechList ids={project.stack} />],
  ];
  return (
    <article className="project" id={project.slug}>
      <header>
        <h3>
          <Link href={`/projects/${project.slug}`}>{project.name}</Link>
        </h3>
        <p className="project-links">
          <ProjectLinks project={project} t={t} />
          <Link className="link" href={`/projects/${project.slug}`}>
            {t.detail}
            <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
          </Link>
        </p>
        <p className="project-summary">
          <Phrases>{project.summary}</Phrases>
        </p>
        <ProjectMeta project={project} />
      </header>
      <div className="project-body">
        <ProjectFigure id={project.figure} locale={locale} eager={eager} />
        <ProjectRows rows={work} />
        <ProjectRows rows={outcome} />
      </div>
    </article>
  );
}

function Section({ id, t, children }: { id: SectionId; t: Copy; children: ReactNode }) {
  return (
    <section id={id}>
      <h2 className="section-title">{t.nav[id]}</h2>
      {children}
    </section>
  );
}

function Row({ side, tag, children }: { side: string; tag?: string; children: ReactNode }) {
  return (
    <li>
      <p className="row-side">
        <Text>{side}</Text>
        {tag && <span>{tag}</span>}
      </p>
      <div>{children}</div>
    </li>
  );
}

/** 이름은 왼쪽, 링크는 오른쪽 */
function RowTitle({ children, link }: { children: ReactNode; link?: ReactNode }) {
  return (
    <div className="row-title">
      <h3>{children}</h3>
      {link}
    </div>
  );
}

/** 분야마다 기술 이름만 나열합니다. */
export function SkillList({ groups, size }: { groups: Portfolio["skills"]; size?: number }) {
  return (
    <ul className="skills">
      {groups.map(group => {
        const Icon = SKILL_ICON[group.icon];
        return (
          <li key={group.label}>
            <h3>
              <Icon size={size ?? 16} strokeWidth={1.8} aria-hidden="true" />
              {group.label}
            </h3>
            <TechList ids={group.items} size={size} />
          </li>
        );
      })}
    </ul>
  );
}

function Skills({ content, t }: SectionProps) {
  return (
    <Section id="skills" t={t}>
      <SkillList groups={content.skills} />
    </Section>
  );
}

function Projects({ content, locale, t }: SectionProps) {
  return (
    <Section id="projects" t={t}>
      {content.projects.map((project, index) => (
        <ProjectCard key={project.slug} project={project} locale={locale} t={t} eager={index === 0} />
      ))}
    </Section>
  );
}

function Papers({ content, t }: SectionProps) {
  return (
    <Section id="papers" t={t}>
      <ul className="rows">
        {content.papers.map(paper => (
          <Row key={paper.title} side={paper.date} tag={paper.grade}>
            <RowTitle link={paper.doi && <External href={doiHref(paper.doi)}>DOI</External>}>{paper.title}</RowTitle>
            <p>
              <Phrases>{`${paper.venue}, ${paper.role}`}</Phrases>
            </p>
          </Row>
        ))}
        {content.patents.map(patent => (
          <Row key={patent.title} side={patent.status} tag={t.patent}>
            <h3>{patent.title}</h3>
            <p>
              <Phrases>{patent.note}</Phrases>
            </p>
          </Row>
        ))}
      </ul>
    </Section>
  );
}

function Grants({ content, t }: SectionProps) {
  return (
    <Section id="grants" t={t}>
      <ul className="rows">
        {content.grants.map(group => (
          <Row key={group.kind} side={group.kind} tag={t.cases(group.items.length)}>
            <p>
              <Phrases>{group.work}</Phrases>
            </p>
            <ul className="grants">
              {group.items.map(item => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <span>{item.org}</span>
                  <span>
                    <Text>{item.period}</Text>
                  </span>
                </li>
              ))}
            </ul>
          </Row>
        ))}
      </ul>
    </Section>
  );
}

function Careers({ content, t }: SectionProps) {
  return (
    <Section id="careers" t={t}>
      <ul className="rows">
        {content.careers.map(career => (
          <Row key={career.period} side={career.period.replace(", ", "\n")}>
            <h3>
              {career.org} <span>{career.role}</span>
            </h3>
            <Lines items={career.items} />
          </Row>
        ))}
      </ul>
    </Section>
  );
}

function Education({ content, t }: SectionProps) {
  return (
    <Section id="education" t={t}>
      <ul className="rows">
        {content.education.map(item => (
          <Row key={item.period} side={item.period}>
            <h3>
              {item.org} <span>{item.degree}</span>
            </h3>
            <p>{item.note}</p>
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
    </Section>
  );
}

function Others({ content, t }: SectionProps) {
  return (
    <Section id="others" t={t}>
      <ul className="rows">
        {content.others.map(item => (
          <Row key={item.name} side={item.period} tag={item.kind}>
            <RowTitle link={item.href && <External href={item.href}>{t.links.code}</External>}>{item.name}</RowTitle>
            <p>
              <Phrases>{item.summary}</Phrases>
            </p>
          </Row>
        ))}
      </ul>
    </Section>
  );
}

function Awards({ content, t }: SectionProps) {
  return (
    <Section id="awards" t={t}>
      <ul className="rows">
        {content.awards.map(item => (
          <Row key={item.date + item.name} side={item.date} tag={item.prize}>
            <RowTitle link={item.href && <External href={item.href}>{t.links.code}</External>}>{item.name}</RowTitle>
            <p>
              <Phrases>{item.summary}</Phrases>
            </p>
            <p className="row-note">
              <Phrases>{`${item.event}, ${item.role}`}</Phrases>
            </p>
          </Row>
        ))}
      </ul>
    </Section>
  );
}

const BODY: Record<SectionId, (props: SectionProps) => ReactNode> = {
  intro: Intro,
  careers: Careers,
  projects: Projects,
  papers: Papers,
  grants: Grants,
  education: Education,
  awards: Awards,
  others: Others,
  skills: Skills,
};

export default function Home() {
  const { locale } = useLanguage();
  const content = getContent(locale);
  const t = COPY[locale];
  usePageMetadata(locale);

  // 다른 화면에서 /#papers 처럼 들어온 경우 그 자리로 옮깁니다.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <Layout>
      {SECTIONS.map(id => {
        const Body = BODY[id];
        return <Body key={id} content={content} locale={locale} t={t} />;
      })}
    </Layout>
  );
}
