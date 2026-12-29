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
import { getContent, type Locale } from "./content";
import { COPY, type Copy } from "./copy";
import { ProjectFigure } from "./figures";
import { Layout, SECTIONS, SectionTitle, type SectionId } from "./Layout";
import { usePageMetadata } from "./metadata";
import type { Portfolio, Project } from "./schema";
import { TechList } from "./TechIcon";

export const HIGHLIGHT_ICON: Record<Portfolio["highlights"][number]["icon"], LucideIcon> = {
  paper: FileText,
  patent: Stamp,
  grant: ClipboardList,
  server: Server,
  work: Briefcase,
  award: Award,
};

export const SKILL_ICON: Record<Portfolio["skills"][number]["icon"], LucideIcon> = {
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
      <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
    </a>
  );
}

export function Lines({ items }: { items: string[] }) {
  return (
    <ul className="lines">
      {items.map(line => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function Intro({ content, t }: SectionProps) {
  const { profile, highlights } = content;
  return (
    <section className="intro" id="intro">
      <div className="card intro-text">
        <h1>{profile.field}</h1>
        {profile.intro.map(line => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <SectionTitle id="intro">{t.nav.intro}</SectionTitle>
      <ul className="card highlights">
        {highlights.map(item => {
          const Icon = HIGHLIGHT_ICON[item.icon];
          return (
            <li key={item.label}>
              <a href={`#${item.to}`}>
                <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
                <strong>{item.value}</strong>
                <b>{item.label}</b>
                <span>{item.note}</span>
              </a>
            </li>
          );
        })}
      </ul>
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

export function SystemList({ project }: { project: Project }) {
  return (
    <dl className="system-list">
      {project.system.map(item => (
        <div key={item.name}>
          <dt>{item.name}</dt>
          <dd>{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ResultList({ project }: { project: Project }) {
  return (
    <ul className="result-list">
      {project.result.map(item => (
        <li key={item.value}>
          <strong>{item.value}</strong>
          <span>{item.note}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProjectMeta({ project }: { project: Project }) {
  return (
    <ul className="project-meta">
      <li>{project.kind}</li>
      <li>{project.period}</li>
      <li>{project.role}</li>
    </ul>
  );
}

function ProjectCard({ project, locale, t, eager }: { project: Project; locale: Locale; t: Copy; eager: boolean }) {
  return (
    <article className="card project" id={project.slug}>
      <header>
        <h3>
          <Link href={`/projects/${project.slug}`}>{project.name}</Link>
        </h3>
        <p className="project-summary">{project.summary}</p>
        <ProjectMeta project={project} />
      </header>
      <div className="project-body">
        <ProjectFigure id={project.figure} locale={locale} eager={eager} />
        <div className="project-text">
          <h4>{t.problem}</h4>
          <Lines items={project.problem} />
          <h4>{t.solution}</h4>
          <Lines items={project.solution} />
          <h4>{t.system}</h4>
          <SystemList project={project} />
        </div>
      </div>
      <div className="project-result">
        <h4>{t.result}</h4>
        <ResultList project={project} />
      </div>
      <footer>
        <TechList ids={project.stack} label={t.stack} />
        <p className="project-links">
          <ProjectLinks project={project} t={t} />
          <Link className="link" href={`/projects/${project.slug}`}>
            {t.detail}
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </p>
      </footer>
    </article>
  );
}

function Section({ id, t, children }: { id: SectionId; t: Copy; children: ReactNode }) {
  return (
    <section id={id}>
      <SectionTitle id={id}>{t.nav[id]}</SectionTitle>
      <div className="card">{children}</div>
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

function Skills({ content, t }: SectionProps) {
  return (
    <Section id="skills" t={t}>
      <ul className="rows skills">
        {content.skills.map(group => {
          const Icon = SKILL_ICON[group.icon];
          return (
            <li key={group.label}>
              <h3>
                <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
                {group.label}
              </h3>
              <div>
                <TechList ids={group.items} />
                <Lines items={group.work} />
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Projects({ content, locale, t }: SectionProps) {
  return (
    <section id="projects">
      <SectionTitle id="projects">{t.nav.projects}</SectionTitle>
      {content.projects.map((project, index) => (
        <ProjectCard key={project.slug} project={project} locale={locale} t={t} eager={index === 0} />
      ))}
    </section>
  );
}

function Papers({ content, t }: SectionProps) {
  return (
    <Section id="papers" t={t}>
      <ul className="rows">
        {content.papers.map(paper => (
          <Row key={paper.title} side={paper.date} tag={paper.grade}>
            <h3>{paper.title}</h3>
            <p>
              {paper.venue}, {paper.role}
              {paper.doi && <External href={doiHref(paper.doi)}>DOI {paper.doi}</External>}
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
    </Section>
  );
}

function Grants({ content, t }: SectionProps) {
  return (
    <Section id="grants" t={t}>
      <ul className="rows">
        {content.grants.map(group => (
          <Row key={group.kind} side={group.kind} tag={t.cases(group.items.length)}>
            <p className="grant-work">{group.work}</p>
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
    </Section>
  );
}

function Careers({ content, t }: SectionProps) {
  return (
    <Section id="careers" t={t}>
      <ul className="rows">
        {content.careers.map(career => (
          <Row key={career.period} side={career.period}>
            <h3>{career.org}</h3>
            <p>{career.role}</p>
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
    </Section>
  );
}

function Others({ content, t }: SectionProps) {
  return (
    <Section id="others" t={t}>
      <ul className="rows">
        {content.others.map(item => (
          <Row key={item.name} side={item.period} tag={item.kind}>
            <h3>{item.name}</h3>
            <p>
              {item.summary}
              {item.href && <External href={item.href}>{t.links.code}</External>}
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
            <h3>{item.name}</h3>
            <p>
              {item.summary}
              {item.href && <External href={item.href}>{t.links.code}</External>}
            </p>
            <p className="row-note">
              {item.event}, {item.role}
            </p>
          </Row>
        ))}
      </ul>
    </Section>
  );
}

const BODY: Record<SectionId, (props: SectionProps) => ReactNode> = {
  intro: Intro,
  skills: Skills,
  careers: Careers,
  projects: Projects,
  papers: Papers,
  grants: Grants,
  education: Education,
  awards: Awards,
  others: Others,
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
