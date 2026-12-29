# Yuseok Kim, portfolio

[한국어](README.md) | [namuori.net](https://namuori.net)

Source of the portfolio site of Yuseok Kim, an AI engineer. All text lives in two JSON files under `content/`, and the site and the PDF share it. Cloudflare Pages builds and deploys every push to `main`.

![Link preview image](client/public/og.png)

## Pages

| Page | Path | Content |
|---|---|---|
| Home | `/` | Results, tech stack, experience, projects, papers, patent, funded research, education, awards |
| Project | `/projects/<slug>` | Problem, solution, what was built, results with charts, test setup |
| Print edition | `/print` | A4 pages saved as the PDF, `?blind=1` leaves out personal details |
| Editor | `/admin` | Forms for the text, saving works only on the dev server |

Korean and English, light and dark.

## Tech stack

React 19, TypeScript, Vite, Vitest, GitHub Actions, Cloudflare Pages

## Development

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
pnpm check && pnpm test && pnpm build
```

Editing, the PDF export and deployment settings are described in [docs/editing.md](docs/editing.md) (Korean).
