import ko from "@content/portfolio.json";
import en from "@content/i18n/portfolio.en.json";
import type { Portfolio, Project } from "./schema";

export type Locale = "ko" | "en";

const CONTENT: Record<Locale, Portfolio> = {
  ko: ko as unknown as Portfolio,
  en: en as unknown as Portfolio,
};

export const getContent = (locale: Locale): Portfolio => CONTENT[locale];

export const findProject = (content: Portfolio, slug: string): Project | undefined =>
  content.projects.find(project => project.slug === slug);
