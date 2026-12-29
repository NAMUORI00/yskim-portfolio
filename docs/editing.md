# 글 수정과 배포

[README로 돌아가기](../README.md)

## 고칠 파일

| 내용 | 파일 |
|---|---|
| 한국어 글 | `content/portfolio.json` |
| 영어 글 | `content/i18n/portfolio.en.json` |
| 메뉴와 이름표 | `client/src/site/copy.ts` |
| 메뉴와 화면의 차례 | `client/src/site/Layout.tsx`의 `SECTION_ICONS` |
| 프로젝트 그림과 앨범 | `client/src/site/figures/`, 앨범의 화면 이름과 설명은 `copy.ts`의 `shots` |
| 앨범에 넣는 화면 | `client/public/images/<이름>-<ko, en>-<1200, 2160>.webp`, 가로 세로 16:10 |
| 결과의 비교 막대 | `content/portfolio.json`의 `projects[].result[].chart` |
| 기술 이름과 아이콘 | `client/src/site/tech.ts` |
| 색과 간격 | `client/src/site/site.css`, 인쇄본은 `client/src/print/print.css` |

`pnpm dev`를 실행하고 `http://localhost:3000/admin`을 열면 두 JSON을 폼으로 고칠 수 있습니다. 저장은 개발 서버에서만 되고, 배포된 사이트의 `/admin`은 안내만 보여 줍니다. 저장할 때 두 언어의 형식, 링크, 숫자가 맞는지 검사합니다. 비교 막대의 값은 편집 화면의 원본 탭에서 고칩니다.

## PDF

```bash
pnpm pdf
pnpm pdf --blind ../portfolio-blind.pdf
```

첫 명령은 사이트에서 내려받는 `client/public/portfolio.pdf`를 새로 만들고 콘텐츠의 해시를 `scripts/portfolio-pdf.sha256`에 남깁니다. 한국어 글을 고치고 PDF를 다시 만들지 않으면 테스트가 실패합니다. 둘째 명령은 이름, 연락처, 학교, 지역을 뺀 블라인드 판을 저장소 밖에 만듭니다. Chrome이 필요합니다.

## 배포

- Pages 프로젝트: `namuori-portfolio-cms`
- 운영 브랜치: `main`, 다른 브랜치는 미리보기 주소로 배포
- 빌드 명령: `pnpm build`
- 출력: `dist/public`
- 운영 주소: `https://namuori.net`

보안 헤더는 `client/public/_headers`에 있습니다. 다른 사이트의 글꼴이나 그림을 쓰려면 이 파일의 `Content-Security-Policy`에도 주소를 더합니다.

## 이전 사이트

2026년 12월까지 쓰던 사이트의 소스는 `archive/site-20261229` 브랜치에 있습니다.
