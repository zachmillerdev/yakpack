# Think Twice

A quiz game of classic interview brain teasers. Players answer in their own words, Claude grades their reasoning, and every puzzle has a full step-by-step explanation.

Built with React, TypeScript and Vite, and hosted on Cloudflare Workers. Every push to `main` deploys automatically.

## Project layout

| Path | What it is |
|---|---|
| `src/puzzles/` | One file per puzzle, plus `index.ts`, which sets the question order. Most edits happen here. |
| `src/puzzles/types.ts` | The `Puzzle` type: every field a puzzle has, with notes on each. |
| `src/components/` | The React components. Each has its own `*.module.css` file next to it. |
| `src/styles/global.css` | Colours, fonts and page-level styles, including dark mode. |
| `src/lib/` | Saving progress in the browser (`progress.ts`) and calling the grader (`grade.ts`). |
| `worker/index.ts` | The server. Grades answers at `POST /api/grade` with the Claude API. |
| `wrangler.toml` | Cloudflare settings: the model, the rate limit, and where the built app lives. |
| `index.html` | The page shell Vite builds from. |

## Editing puzzles

- **Change a puzzle:** edit its file in `src/puzzles/`. The question, explanation and walkthrough are HTML. Only the question sentence goes in `<b>`.
- **Add a puzzle:** copy an existing file, give it a new `id`, fill in every field, then import it in `src/puzzles/index.ts` and add it to the `PUZZLES` list where you want it to appear.
- **Reorder the questions:** reorder the `PUZZLES` list in `src/puzzles/index.ts`. Question numbers follow that order.
- **Never change an existing puzzle's `id`.** Players' saved progress is keyed by it.

The grader reads the same puzzle files, including each puzzle's `gradingNotes`, so there's nothing else to update.

## Styling

Styles use CSS Modules: each component imports its own `Name.module.css`, and class names are scoped to that component automatically. Colours and fonts are CSS variables in `src/styles/global.css`; use those instead of hard-coded colours so dark mode keeps working.

Puzzle HTML uses a few plain class names (`math`, `tbl`, `cards`). Their styles are in `src/components/RichText.module.css`.

## Running it on your computer

Requires Node.js.

```sh
npm install
npm run dev          # the app with live reload, at http://localhost:5173
```

Grading needs the Worker too. In a second terminal:

```sh
echo 'ANTHROPIC_API_KEY="your-key"' > .dev.vars   # once; .dev.vars is git-ignored
npm run dev:worker   # the Worker at http://localhost:8787; the app forwards /api requests to it
```

Without the Worker running, the game still works and falls back to letting you mark your own answers.

Other commands:

- `npm run build` type-checks everything and builds the app into `dist/`.
- `npm run preview` builds, then runs the app and Worker together the way Cloudflare does, at http://localhost:8787.

## Deploying

Cloudflare builds and deploys every push to `main` (it runs `npm install`, then `npx wrangler deploy`, which runs `npm run build` first). If a build fails, the site keeps the last working version; the error is in the Worker's Builds tab in the Cloudflare dashboard.

The API key must be saved in the Cloudflare dashboard as a **Secret** named `ANTHROPIC_API_KEY` (Worker → Settings → Variables and Secrets). Plain text variables are replaced on every deploy; secrets are not.

To change the grading model or the rate limit, edit `MODEL` or `[ratelimits.simple]` in `wrangler.toml`.

## How grading works

1. The player submits an answer. The page sends only the puzzle's `id` and the answer to `/api/grade`.
2. The Worker looks up that puzzle, asks Claude for a verdict (correct, partially correct or incorrect) and a short note, and sends them back.
3. If grading isn't available (no key, rate limit, or an API problem), the page lets the player mark their own answer. Anthropic's error reason is included in the failed response, visible in the browser's Network tab.

Answers are capped at 3,000 characters and only this game's puzzles can be graded, so the endpoint can't be used as a general-purpose Claude proxy. Each visitor is limited to 10 grades a minute.
