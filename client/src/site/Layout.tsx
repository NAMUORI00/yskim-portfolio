import {
  ArrowDownToLine,
  Award,
  Briefcase,
  ChartNoAxesColumn,
  ClipboardList,
  Code,
  FileText,
  FolderGit2,
  GraduationCap,
  Layers,
  Mail,
  Moon,
  NotebookText,
  Sun,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getContent } from "./content";
import { COPY } from "./copy";
import type { Portfolio } from "./schema";
import { GITHUB_PATH } from "./tech";
import { useActiveSection } from "./useActiveSection";

export type SectionId = keyof (typeof COPY)["ko"]["nav"];

/** 화면과 메뉴의 차례 */
const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  intro: ChartNoAxesColumn,
  skills: Layers,
  careers: Briefcase,
  projects: Code,
  papers: FileText,
  grants: ClipboardList,
  education: GraduationCap,
  awards: Award,
  others: FolderGit2,
};
export const SECTIONS = Object.keys(SECTION_ICONS) as SectionId[];

/** 아이콘과 이름, 가는 선으로 된 구역 제목 */
export function SectionTitle({ id, children }: { id: SectionId; children: ReactNode }) {
  const Icon = SECTION_ICONS[id];
  return (
    <h2 className="section-title">
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
      {children}
    </h2>
  );
}

function GithubMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={GITHUB_PATH} />
    </svg>
  );
}

function ContactIcon({ type }: { type: Portfolio["profile"]["contacts"][number]["type"] }) {
  if (type === "github") return <GithubMark size={16} />;
  const Icon = type === "email" ? Mail : NotebookText;
  return <Icon size={16} strokeWidth={1.8} aria-hidden="true" />;
}

function Contacts({ contacts }: { contacts: Portfolio["profile"]["contacts"] }) {
  return (
    <ul className="contacts">
      {contacts.map(contact => (
        <li key={contact.type}>
          <a href={contact.href} {...(contact.type === "email" ? {} : { target: "_blank", rel: "noreferrer" })}>
            <ContactIcon type={contact.type} />
            {contact.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Preferences() {
  const { locale, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const t = COPY[locale];
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <div className="preferences">
      <button type="button" onClick={toggleTheme}>
        <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
        {theme === "dark" ? t.toLight : t.toDark}
      </button>
      <button type="button" onClick={toggleLocale} lang={locale === "ko" ? "en" : "ko"}>
        {t.otherLanguage}
      </button>
    </div>
  );
}

/** 왼쪽 프로필 칸과 본문. project 는 상세 페이지에서 보고 있는 프로젝트입니다. */
export function Layout({ children, project }: { children: ReactNode; project?: string }) {
  const { locale } = useLanguage();
  const t = COPY[locale];
  const { profile, projects } = getContent(locale);
  const slugs = projects.map(item => item.slug);
  const passed = useActiveSection([...SECTIONS, ...slugs].sort((a, b) => order(a, slugs) - order(b, slugs)));
  const active = project ?? passed;
  const inProjects = active === "projects" || slugs.includes(active ?? "");

  return (
    <div className="site">
      <header className="side">
        <div className="side-profile">
          <Link className="side-photo" href="/" aria-label={t.home}>
            <img src={profile.avatar} width={96} height={96} alt="" />
          </Link>
          <div>
            <p className="side-name">
              <Link href="/">{profile.name}</Link>
            </p>
            <p className="side-role">{profile.role}</p>
          </div>
          <p className="side-status">{profile.status}</p>
        </div>
        <nav className="side-nav" aria-label={t.menu}>
          <ul>
            {SECTIONS.map(id => {
              const Icon = SECTION_ICONS[id];
              const current = id === "projects" ? inProjects : active === id;
              return (
                <li key={id}>
                  <a href={`/#${id}`} aria-current={current ? "true" : undefined}>
                    <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                    {t.nav[id]}
                  </a>
                  {id === "projects" && inProjects && (
                    <ul>
                      {projects.map(item => (
                        <li key={item.slug}>
                          <a href={project ? `/projects/${item.slug}` : `/#${item.slug}`} aria-current={active === item.slug ? "true" : undefined}>
                            {item.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="side-foot">
          <a className="button" href="/portfolio.pdf" download={t.pdfFile}>
            <ArrowDownToLine size={16} strokeWidth={2} aria-hidden="true" />
            {t.pdf}
          </a>
          <Contacts contacts={profile.contacts} />
          <Preferences />
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

/** 화면에 놓인 차례: 프로젝트 하나하나는 프로젝트 구역 안에 있습니다. */
function order(id: string, slugs: string[]): number {
  const section = SECTIONS.indexOf(id as SectionId);
  return section >= 0 ? section : SECTIONS.indexOf("projects") + (slugs.indexOf(id) + 1) / 100;
}
