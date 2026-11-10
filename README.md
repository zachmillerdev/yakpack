# Think Twice

A quiz game of classic interview brain teasers. Players answer in their own words, Claude grades their reasoning, and every puzzle has a full step-by-step explanation.

It runs on Cloudflare Workers. The Worker serves the game page and grades answers with your Anthropic API key, so players don't need a Claude account.

## What's in here

| Path | What it is |
|---|---|
| `public/index.html` | The whole game: puzzles, hints, answers, explanations and styling. Edit puzzles here. |
| `src/worker.js` | The server. Grades answers at `POST /api/grade` by calling the Claude API. |
| `scripts/build-grading.mjs` | Copies each puzzle's text and grading notes out of `index.html` into `src/grading.json`. Runs automatically before every deploy. |
| `src/grading.json` | Generated. Don't edit it by hand. |
| `wrangler.toml` | Cloudflare settings: the model, the rate limit, and where the page lives. |

## Set it up (one time)

### 1. Put the code on GitHub

1. On github.com, click **New repository**. Name it `think-twice`. Private is fine. Don't add a README (this folder already has one).
2. On the new repository's page, click **uploading an existing file**.
3. Drag in everything from this folder (`public`, `scripts`, `src`, `package.json`, `package-lock.json`, `wrangler.toml`, `README.md`, `.gitignore`) and click **Commit changes**.
   If your computer hides `.gitignore`, that's fine; it isn't needed for deploying.

### 2. Get an Anthropic API key

1. Sign in at [console.anthropic.com](https://console.anthropic.com) and add a payment method.
2. Create an API key and copy it. You'll only see it once.
3. **Set a monthly spend limit** in the console's billing or limits settings. This caps your bill even if the link spreads further than you meant.

Grading uses Claude Haiku, the cheapest model. Each grade is a short request, so it typically costs well under a cent.

### 3. Connect the repository to Cloudflare

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) (a free account is fine).
2. Go to **Workers & Pages** → **Create** → **Import a repository**, and connect your GitHub account when asked.
3. Choose the `think-twice` repository. Leave the build settings as they are (the deploy command is `npx wrangler deploy`) and click **Deploy**.

### 4. Add your API key as a secret

1. Open the new `think-twice` Worker → **Settings** → **Variables and Secrets** → **Add**.
2. Type: **Secret**. Name: `ANTHROPIC_API_KEY`. Value: your key. Save and deploy.

Your game is now live at `https://think-twice.<your-subdomain>.workers.dev`. Share that link.

## Making changes

Edit files on GitHub (or push from your computer). Every commit to the main branch redeploys automatically within a minute or two.

- **Add or edit a puzzle:** change `public/index.html`. A puzzle needs an entry in `PUZZLES`, grading notes in `MODES`, a short answer in `ANSWERS`, and optionally a walkthrough in `DETAIL`. The deploy step rebuilds the grader's copy for you.
- **Change the model:** edit `MODEL` in `wrangler.toml`.
- **Change the rate limit:** edit `limit` under `[ratelimits.simple]` in `wrangler.toml` (grades per visitor per minute). `period` can only be 10 or 60 seconds.

## How grading works

1. The player submits an answer. The page sends only the puzzle's id and the answer to `/api/grade`.
2. The Worker looks up that puzzle's text and grading notes, asks Claude for a verdict (correct, partial or incorrect) plus a short note, and sends it back.
3. If grading isn't available (no key set, the limit was hit, or the API had a problem), the page falls back to letting the player mark themselves.

The page can only ask for grades on its own puzzles, and answers are capped at 3,000 characters, so the endpoint can't be used as a general-purpose Claude proxy.

## Running it on your computer (optional)

Requires Node.js.

```sh
npm install
echo 'ANTHROPIC_API_KEY="your-key"' > .dev.vars
npm run dev
```

Then open http://localhost:8787. `.dev.vars` is git-ignored, so your key won't be committed.
