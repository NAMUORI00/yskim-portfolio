# 콘텐츠 수정과 운영

[README로 돌아가기](../README.md)

## 수정할 파일

| 내용 | 원본 |
|---|---|
| 프로필과 소개 | `content/profile.json` |
| 논문·학력·경력 | `content/education.json` |
| 기술·관심 오픈소스 | `content/skills.json`, `content/starred.json` |
| 연구 관심 분야 | `content/research/*.mdx` |
| 프로젝트 | `content/projects/*.mdx` |
| 프로젝트 자세히 보기(요약·비교·모듈) | `client/src/components/capabilities/projectInsights.ts`, 모듈 흐름 도식은 같은 폴더의 `capability*.ts` |
| 표시 순서 | `content/order.json` |
| 영어 번역 | `content/i18n/en.json` |
| 사이트 정보 | `content/site.json` |
| 이미지·첨부 | `client/public/` |
| 화면과 스타일 | `client/src/` |

MDX의 앞부분에는 제목·설명·상태 등 메타데이터를, 아래에는 본문을 작성합니다. 공개 항목은 `status: published`로 지정합니다. 한국어를 수정하면 같은 키의 영어 번역도 갱신합니다. 변경 사항은 Git diff로 검토합니다.

## 배포

- Pages 프로젝트: `namuori-portfolio-cms` (기존 도메인 연결 유지)
- 운영 브랜치: `main`
- 빌드 명령: `pnpm build`
- 출력: `dist/public`
- 운영 주소: `https://namuori.net`

## 관심 오픈소스 자동 갱신

GitHub 공개 스타 목록의 최근 6개를 매일 07:23 KST에 갱신합니다(예약 실행은 지연될 수 있습니다). `.github/workflows/sync-starred.yml`에서 `scripts/sync-starred.mjs`를 실행하고 검사 후 변경이 있을 때만 Git에 저장합니다. Cloudflare는 main의 변경을 자동 배포합니다. API 오류 시 기존 목록을 보존하며 개인 토큰이나 비공개 저장소를 사용하지 않습니다. 수동 갱신은 Actions의 Update recent GitHub stars에서 실행할 수 있습니다.

## 이전 Notion 연동

2026-10-01부터 Notion 자동 동기화와 미디어 프록시를 제거했습니다. 기존 포트폴리오 관리 페이지는 전체 백업 후 휴지통으로 이동했으며, 블로그용 Notion 페이지는 유지합니다. `content/`는 캐시가 아닌 정식 원본이며 자동 가져오기로 덮어쓰지 않습니다. 이전에 내려받은 정적 이미지도 Git에서 계속 관리합니다. [전환 기록](notion-cms.md)

## 포트폴리오 보기와 편집 화면

`/portfolio`는 PDF 포트폴리오(`/print`)와 같은 원본인 `content/print.json`을 웹에서 읽는 화면입니다. 구조도의 상자를 누르면 나오는 설명은 상자마다 `note`에 적습니다. 영어 화면의 문장은 한국어 문장을 열쇠로 쓰는 사전 `content/i18n/print.en.json`에서 가져오며, 한국어 문장을 고치면 그 문장만 한국어로 나옵니다.

`pnpm dev`를 실행하고 `http://localhost:3000/admin`을 열면 `content/`의 파일을 폼으로 고칠 수 있습니다. 저장은 이 컴퓨터에서 실행한 개발 서버에서만 되고, 배포판의 `/admin`은 안내만 보여 줍니다. 저장한 뒤에는 Git diff로 확인하고 커밋합니다.

| 탭 | 하는 일 | 저장하는 파일 |
|---|---|---|
| 기술 | 기술 추가와 삭제, 묶음과 순서, 근거 문장 추가, PDF 기술 표 | `content/knowledge/catalog.json`, `content/skills.json`, `content/print.json`, 근거를 다는 글(`content/projects/*.mdx`, `content/research/*.mdx`, `content/education.json`, `content/knowledge/supplemental.json`) |
| 포트폴리오와 PDF | 표지, 소개, 연구 개요, 대표 프로젝트, 논문과 기록 | `content/print.json` |
| 프로필과 이력 | 프로필, 논문과 학력과 경력, 표시 순서 | `content/profile.json`, `content/education.json`, `content/order.json` |
| 번역 점검 | 영어가 없는 문장과 원문이 바뀐 항목 확인 | `content/i18n/print.en.json`, `content/i18n/source-revisions.json` |
| 원본 편집 | 파일의 글을 그대로 수정, 새 프로젝트 글 만들기 | 고른 파일, 새 글은 `content/projects/<slug>.mdx`와 `content/order.json` |

사이트 기술 스택에는 근거 문장이 있는 기술만 나옵니다. 기술을 추가할 때는 프로젝트, 연구 관심, 이력의 글에서 그 기술을 쓴 문장을 근거로 고르고, 문장이 아직 없으면 원본 편집에서 글에 먼저 적거나 기술 목록에만 올립니다. 빌드와 같은 검사(콘텐츠 형식, 지식 근거, PDF 참조)를 통과해야 저장됩니다. 파일 삭제는 편집 화면에서 하지 않고 Git으로 합니다.

PDF 포트폴리오에 나오는 글을 고치면 `pnpm vitest run -u src/print/PrintPortfolio.regression.test.tsx`로 인쇄본 회귀 스냅숏을 갱신합니다. 대표 프로젝트 수를 바꾸면 쪽수가 달라지므로 `client/src/print/PrintPortfolio.test.tsx`의 쪽수도 함께 고칩니다.
