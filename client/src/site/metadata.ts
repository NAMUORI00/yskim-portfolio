import { useEffect } from "react";
import { getContent, type Locale } from "./content";

function setMeta(selector: string, content: string) {
  document.head.querySelector<HTMLMetaElement>(selector)?.setAttribute("content", content);
}

/** 창 제목과 설명을 지금 보는 화면과 언어에 맞춥니다. */
export function usePageMetadata(locale: Locale, page?: { title: string; description: string }) {
  const { site, profile } = getContent(locale);
  const title = page ? `${page.title} | ${profile.name}` : site.title;
  const description = page?.description ?? site.description;
  useEffect(() => {
    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:locale"]', locale === "en" ? "en_US" : "ko_KR");
  }, [title, description, locale]);
}
