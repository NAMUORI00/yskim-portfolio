import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { COPY } from "./copy";
import { Layout } from "./Layout";

export default function NotFound() {
  const { locale } = useLanguage();
  const t = COPY[locale];
  return (
    <Layout>
      <section className="not-found">
        <h1>{t.notFound}</h1>
        <Link className="button" href="/">
          {t.home}
        </Link>
      </section>
    </Layout>
  );
}
