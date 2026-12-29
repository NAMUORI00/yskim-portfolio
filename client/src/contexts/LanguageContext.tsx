import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Locale } from "@/site/content";

const STORAGE_KEY = "locale";

const LanguageContext = createContext<{ locale: Locale; toggleLocale: () => void } | null>(null);

function initialLocale(): Locale {
  const requested = new URLSearchParams(window.location.search).get("lang");
  if (requested === "en" || requested === "ko") return requested;
  return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ko";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.lang = locale;
    // 영어 화면은 주소를 그대로 보내도 영어로 열리게 합니다.
    const url = new URL(window.location.href);
    if (locale === "en") url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    window.history.replaceState(window.history.state, "", url);
  }, [locale]);

  const value = useMemo(() => ({ locale, toggleLocale: () => setLocale(current => (current === "ko" ? "en" : "ko")) }), [locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
