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
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getContent } from "./content";
import { COPY, type Copy } from "./copy";
import type { Portfolio } from "./schema";
import { GITHUB_PATH } from "./tech";
import { useActiveSection } from "./useActiveSection";

export type SectionId = keyof (typeof COPY)["ko"]["nav"];

/** 화면과 메뉴의 차례 */
const SECTION_ICONS: Record<SectionId, LucideIcon> = {
  intro: ChartNoAxesColumn,
  careers: Briefcase,
  projects: Code,
  papers: FileText,
  grants: ClipboardList,
  education: GraduationCap,
  awards: Award,
  others: FolderGit2,
  skills: Layers,
};
export const SECTIONS = Object.keys(SECTION_ICONS) as SectionId[];

function GithubMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={GITHUB_PATH} />
    </svg>
  );
}

function ContactIcon({ type }: { type: Portfolio["profile"]["contacts"][number]["type"] }) {
  if (type === "github") return <GithubMark size={13} />;
  const Icon = type === "email" ? Mail : NotebookText;
  return <Icon size={13} strokeWidth={2} aria-hidden="true" />;
}

function Contacts({ contacts }: { contacts: Portfolio["profile"]["contacts"] }) {
  return (
    <ul className="contacts">
      {contacts.map(contact => (
        <li key={contact.type}>
          <a href={contact.href} {...(contact.type === "email" ? {} : { target: "_blank", rel: "noreferrer" })}>
            <span className="contact-icon">
              <ContactIcon type={contact.type} />
            </span>
            {contact.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

function PdfButton({ t }: { t: Copy }) {
  return (
    <a className="button" href="/portfolio.pdf" download={t.pdfFile}>
      <ArrowDownToLine size={15} strokeWidth={2} aria-hidden="true" />
      {t.pdf}
    </a>
  );
}

function Preferences() {
  const { locale, toggleLocale } = useLanguage();
  const { theme, setTheme } = useTheme();
  const t = COPY[locale];
  const [short, name] = t.otherLanguage;
  return (
    <div className="preferences">
      <button type="button" className="language" title={name} onClick={toggleLocale}>
        {short}
      </button>
      <div className="theme-switch" role="group" aria-label={t.theme}>
        <button type="button" title={t.light} aria-label={t.light} aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
          <Sun size={15} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" title={t.dark} aria-label={t.dark} aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
          <Moon size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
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
  const menu = useMenuPosition(inProjects ? "projects" : active);

  return (
    <div className={project ? "site is-project" : "site"}>
      <header className="side">
        <div className="side-profile">
          <div className="side-top">
            <Link className="side-photo" href="/" aria-label={t.home}>
              <img src={profile.avatar} width={96} height={96} alt="" />
            </Link>
            <Preferences />
          </div>
          <p className="side-name">
            <Link href="/">{profile.name}</Link>
          </p>
          <p className="side-role">{profile.role}</p>
          <p className="side-degree">{profile.degree}</p>
          <p className="side-status">{profile.status}</p>
          <PdfButton t={t} />
        </div>
        <nav className="side-nav" aria-label={t.menu} ref={menu}>
          <ul>
            {SECTIONS.map(id => {
              const Icon = SECTION_ICONS[id];
              const current = id === "projects" ? inProjects : active === id;
              return (
                <li key={id} className={id === "projects" && inProjects ? "is-open" : undefined}>
                  <a href={`/#${id}`} aria-current={current ? "true" : undefined}>
                    <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                    {t.nav[id]}
                  </a>
                  {id === "projects" && (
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
        <Contacts contacts={profile.contacts} />
      </header>
      <main>{children}</main>
      {/* 옆 칸이 위로 올라가는 좁은 화면에서만 보입니다. */}
      <footer className="foot">
        <Contacts contacts={profile.contacts} />
        <PdfButton t={t} />
      </footer>
    </div>
  );
}

/** 가로로 미는 메뉴에서 지금 보는 구역의 이름을 가운데로 옮깁니다. */
function useMenuPosition(current: string | undefined) {
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = menu.current;
    const link = bar?.querySelector<HTMLElement>("a[aria-current]");
    if (!bar || !link || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({ left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2 });
  }, [current]);
  return menu;
}

/** 화면에 놓인 차례: 프로젝트 하나하나는 프로젝트 구역 안에 있습니다. */
function order(id: string, slugs: string[]): number {
  const section = SECTIONS.indexOf(id as SectionId);
  return section >= 0 ? section : SECTIONS.indexOf("projects") + (slugs.indexOf(id) + 1) / 100;
}
