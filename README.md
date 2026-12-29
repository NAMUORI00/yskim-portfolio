# 김유석 포트폴리오

[English](README.en.md) | [사이트 namuori.net](https://namuori.net)

AI 엔지니어 김유석의 포트폴리오 사이트 소스입니다. 글은 `content/`의 JSON 두 개에 있고, 사이트와 PDF가 같은 글을 씁니다. `main`에 반영하면 Cloudflare Pages가 빌드해 배포합니다.

![링크 미리보기 그림](client/public/og.png)

## 화면

| 화면 | 주소 | 내용 |
|---|---|---|
| 처음 화면 | `/` | 성과, 기술 스택, 경력, 프로젝트, 논문, 특허, 연구과제, 학력, 수상 |
| 프로젝트 상세 | `/projects/<이름>` | 문제, 해결, 구현, 결과와 그래프, 검증 환경 |
| 인쇄본 | `/print` | PDF로 저장하는 A4 화면, `?blind=1`은 개인 정보를 뺀 판 |
| 편집 화면 | `/admin` | 글을 고치는 폼, 저장은 개발 서버에서만 동작 |

한국어와 영어, 밝은 화면과 어두운 화면을 지원합니다.

## 기술 스택

React 19, TypeScript, Vite, Vitest, GitHub Actions, Cloudflare Pages

## 개발

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
pnpm check && pnpm test && pnpm build
```

글을 고치는 방법, PDF 만들기, 배포 설정은 [docs/editing.md](docs/editing.md)에 있습니다.
