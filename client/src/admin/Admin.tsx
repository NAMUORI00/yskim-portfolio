/*
 * 콘텐츠 편집 화면 (/admin). 저장은 로컬 개발 서버(pnpm dev)에서만 되므로,
 * 배포판에는 편집기 코드를 넣지 않고 안내만 둡니다.
 */
import { lazy, Suspense, useEffect } from "react";

const AdminEditor = import.meta.env.DEV ? lazy(() => import("./AdminEditor")) : null;

export default function Admin() {
  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.append(robots);
    document.title = "콘텐츠 편집";
    return () => robots.remove();
  }, []);

  if (AdminEditor)
    return (
      <Suspense fallback={null}>
        <AdminEditor />
      </Suspense>
    );
  return (
    <main className="not-found">
      <h1>콘텐츠 편집</h1>
      <p>
        저장소를 내려받아 <code>pnpm dev</code>를 실행한 뒤 <code>http://localhost:3000/admin</code>에서 편집할 수 있습니다.
      </p>
    </main>
  );
}
