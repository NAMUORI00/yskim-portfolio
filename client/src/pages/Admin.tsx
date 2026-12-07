/*
 * 콘텐츠 편집 화면 (/admin).
 * 저장은 로컬 개발 서버(pnpm dev)의 편집 API가 content 폴더에 씁니다. 배포판에는 그 API가 없으므로
 * 편집기를 불러오지 않고 안내만 보여 줍니다 (편집기 코드는 배포판 번들에 들어가지 않습니다).
 */
import { lazy, Suspense, useEffect } from "react";
import { Link } from "wouter";

const AdminEditor = import.meta.env.DEV ? lazy(() => import("@/admin/AdminEditor")) : null;

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    const previous = document.title;
    document.title = "콘텐츠 편집";
    return () => {
      meta.remove();
      document.title = previous;
    };
  }, []);
}

export default function Admin() {
  useNoIndex();
  if (AdminEditor)
    return (
      <Suspense fallback={<p style={{ padding: 24 }}>편집 화면을 불러오는 중…</p>}>
        <AdminEditor />
      </Suspense>
    );
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "72px 24px", lineHeight: 1.8 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16 }}>콘텐츠 편집</h1>
      <p>
        콘텐츠 편집은 로컬에서만 저장됩니다. 저장소를 내려받아 <code>pnpm dev</code>를 실행한 뒤 <code>http://localhost:3000/admin</code>을 열어 주세요.
      </p>
      <p>편집한 내용은 content 폴더의 파일로 저장되고, 커밋해 올리면 배포판에 반영됩니다.</p>
      <p style={{ marginTop: 20 }}>
        <Link href="/portfolio" style={{ textDecoration: "underline" }}>
          포트폴리오 보기
        </Link>
        {"  "}
        <Link href="/" style={{ textDecoration: "underline" }}>
          홈으로
        </Link>
      </p>
    </main>
  );
}
