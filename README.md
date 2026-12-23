# Walkthrough

Find your way around any public GitHub codebase.

Paste a GitHub repo and Walkthrough picks the 5–8 files to read first, puts them in order, and explains each one from its actual code: what it does, which lines matter, and what it connects to. Explanations come in 11 languages. Built as the capstone for the FlyRank AI Internship (Frontend AI Engineering track).

**Live:** <https://walkthrough-proj.vercel.app>

| Home | Tour |
| --- | --- |
| ![Home page](docs/screenshots/home.jpeg) | ![Tour page](docs/screenshots/tour.jpeg) |

## Why

- Groupmates inherit code they didn't write and don't know where to start.
- Project defenses ask "explain this part," and reading a repo cold is slow.
- READMEs say *what* a project is, rarely *where to start reading*.

## Features

- **A route, not a search.** An overview of the project, then 5–8 stops in reading order. Previous / Next, visited stops, and a finish screen that points to the contributing guide and beginner-friendly issues.
- **Explanations from the code.** At each stop the AI reads the file, explains it, and marks up to four line ranges. Click a range to jump to it, or open it on GitHub.
- **Connected files.** Links to files this one uses, shown only when they exist in the repo.
- **Your language.** English, Filipino, Spanish, Portuguese, French, Indonesian, Hindi, Arabic (right-to-left), Japanese, Korean or Simplified Chinese. The interface itself is in English.
- **Pick up where you left off.** The 12 most recent tours are saved in the browser, with their explanations. Reopening one makes no AI calls for what is already there.
- **Share a tour.** The link holds the stops and the commit, so the other person sees the same route. No account, no database.
- **Every file is reachable.** A filterable file tree; any file can be explained on request.
- **Honest states.** Loading, streaming, error and retry for each AI feature, and a note when only part of a long file was read. Full list in [docs/FAILURES.md](docs/FAILURES.md).
- **Accessible.** Semantic HTML, keyboard navigation, visible focus, polite status updates, no motion under `prefers-reduced-motion`. See [docs/AUDIT.md](docs/AUDIT.md).
- Per-IP rate limits and request size caps on the API routes, and a `/health` page.

## How it works

1. **`getRepoTree`**: the tour route (`POST /api/tour`) forces the model to call this tool first. It pins the latest commit and fetches its file tree, the repo description and the start of the README.
2. **`planTour`**: the model must then call this tool with a summary and its picks. The tool drops any path that isn't in the fetched tree.
3. **`explainFile`**: when a stop opens, `POST /api/explain` sends that one file, with numbered lines, to the model. Line ranges outside the file are dropped.
4. **Code panel**: `GET /api/file` returns the file highlighted with Shiki.

Everything is pinned to one commit, so line numbers and links don't drift when the repo changes.

All AI and GitHub calls run on the server. File paths, READMEs and file contents from GitHub are treated as untrusted input in the prompts, and AI output is only ever shown as plain text.

## Stack

- Next.js 16 (App Router) + TypeScript (strict), React 19 with the React Compiler
- Tailwind CSS 4, shadcn/ui components on Base UI primitives, one light theme (Overpass, JetBrains Mono for code)
- Vercel AI SDK with Groq: `openai/gpt-oss-120b` plans tours, `openai/gpt-oss-20b` explains files (Groq counts quota per model). Each is a constant at the top of its route (`src/app/api/tour/route.ts`, `src/app/api/explain/route.ts`).
- Zod for tool input and request validation
- Shiki for server-side syntax highlighting
- GitHub REST API for repo contents
- Vitest, Testing Library and axe-core for tests
- Deployed on Vercel

## Getting started

You'll need Node.js LTS and npm.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

`.env.local` is gitignored. Only `.env.example` is committed.

### Environment variables

| Name | Required? | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes, for tour generation | Groq API key. Free key from [console.groq.com](https://console.groq.com). Without it, the tour shows a "provider isn't configured" message. |
| `GITHUB_TOKEN` | No | GitHub personal access token. Raises the GitHub API rate limit from 60 to 5,000 requests per hour. |
| `ENABLE_SABOTAGE` | No (Preview/Development only) | Set to `1` to enable the `?sabotage=` failure-injection modes on the tour page. Ignored in Production even if set. See [docs/FAILURES.md](docs/FAILURES.md). |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build |
| `npm test` | Run all Vitest tests once |
| `npm run test:coverage` | Run tests with a V8 coverage report |
| `npm run lint` | Run ESLint |

## Screens

| Route | Purpose |
| --- | --- |
| `/` | Home: the repo input, language choice, recent tours and an example stop. |
| `/tour/[owner]/[repo]` | Tour: route, explanation and code. `?lang=` sets the explanation language; `#tour=` holds a shared tour. |
| `/about` | How it works, and its limits. |
| `/health` | Live GitHub API rate limit (remaining / limit, reset time) and whether a token is configured. |
| any unknown route | Custom 404 page. |

## Tool contract

The tour route (`POST /api/tour`, body `{ owner, repo, lang?, sabotage? }`) runs two forced steps: the model calls `getRepoTree`, then `planTour`. Both tools run on the server. If `getRepoTree` fails, the model skips `planTour` and replies with one sentence (the UI shows the tool's error instead). The route stops the model after 25 seconds (`maxDuration` is 30).

Before calling the model, the route checks:

| Check | Response |
| --- | --- |
| More than 10 requests from one IP in 10 minutes | 429 with `Retry-After` (seconds): `Too many requests from your network. Try again in N minutes.` |
| Body over 10 KB (by `content-length` or by the bytes actually read) | 413 `That request is too large.` |
| Body isn't a valid `{ owner, repo }` | 400 `That doesn't look like a valid owner/repo.` |
| `GROQ_API_KEY` not set | 500 `The AI provider isn't configured. Set GROQ_API_KEY in .env.local and restart the server.` |

### `getRepoTree`

Defined in `src/lib/tools/getRepoTree.ts`.

**Input** (Zod, same rules as the home page form):

| Field | Type | Rule |
| --- | --- | --- |
| `owner` | string | 1–39 letters, digits or hyphens; no leading or trailing hyphen |
| `repo` | string | 1–100 letters, digits, `.`, `_` or `-`; not `.` or `..` |

**Output:**

```ts
{
  owner: string;
  repo: string;
  defaultBranch: string;
  sha: string;          // commit the tour is pinned to
  description: string;  // from GitHub, may be empty
  readme: string;       // first 1,500 characters, empty if there is none
  totalFiles: number;   // files left after filtering, before the cap
  files: string[];      // at most 300 paths, sorted by path (see "Which files are kept")
  truncated: boolean;   // true if capped at 300 or GitHub truncated the tree
}
```

Filtered out: `node_modules/`, `.git/`, lockfiles, images, fonts and other binaries.

**Which files are kept** when a repo has more than 300: root files and source code first, then other files, then docs, examples, tests, evals and dot-folders. Within each group the tool takes every folder's first file, then every folder's second file, and so on (shallowest first), so one large folder can't use up the whole budget.

**Errors** (thrown, so the UI shows the tool's `output-error` state):

| Cause | Message |
| --- | --- |
| 404 | `Repository not found or private.` |
| 409 (empty repo), or nothing left after filtering | `This repo has no files we can tour: after skipping binaries, lockfiles and node_modules, nothing is left. Try another repo.` |
| 403 with `x-ratelimit-remaining: 0`, or 429, with `x-ratelimit-reset` | `GitHub rate limit reached. Try again after HH:MM.` (server local time) |
| Anything else, including network failures | `Couldn't reach GitHub.` |

**Example output** (illustrative):

```json
{
  "owner": "vercel",
  "repo": "ms",
  "defaultBranch": "main",
  "sha": "0123456789abcdef0123456789abcdef01234567",
  "description": "Tiny millisecond conversion utility",
  "readme": "# ms\n…",
  "totalFiles": 8,
  "files": [
    ".eslintrc.js",
    ".github/workflows/ci.yml",
    "README.md",
    "license.md",
    "package.json",
    "src/index.test.ts",
    "src/index.ts",
    "tsconfig.json"
  ],
  "truncated": false
}
```

### `planTour`

Defined in `src/lib/tools/planTour.ts`. The model records its picks here instead of writing free text, so the UI gets structured, validated steps.

**Input:** `{ summary: string; steps: { path: string; reason: string }[] }`, 1–8 steps (the prompt asks for 5–8), in reading order.

**Output:** the same shape: the input with any path that isn't in the fetched tree removed (exact match), duplicates dropped, at most 8.

**Error:** `The AI model didn't pick any files from the tree.` when no path survives.

### `explainFile`: `POST /api/explain`

Defined in `src/lib/tools/explainFile.ts`. Body: `{ owner, repo, ref, path, lang? }`. One forced tool call, streamed.

**Output:**

```ts
{
  explanation: string;
  keyLines: { start: number; end: number; note: string }[]; // at most 4, inside the lines read
  related: string[];   // as written in the code; the browser matches them to real files
  linesRead: number;   // lines the model saw
  totalLines: number;
}
```

Only the first 8,000 characters are sent, cut at a line break, because the Groq quota is 8,000 tokens a minute per model. Limited to 40 requests per IP in 10 minutes. Broken tool calls are retried once automatically. When the quota is used up the route answers "busy" at once instead of waiting.

### Shared tours: `GET /api/tree`

Query: `owner`, `repo`, `ref` (a full commit SHA). Returns the `getRepoTree` output for that commit, so a shared link opens without an AI call. The plan in the link is validated and its paths are checked against this tree. Limited to 30 requests per IP in 10 minutes.

### File contents: `GET /api/file`

Not a model tool: the code panel calls it directly. Query: `owner`, `repo`, `ref` (branch, up to 255 characters, no whitespace), `path` (up to 1,000 characters). Paths must be relative with no empty, `.` or `..` segments.

Returns JSON `{ html, truncated, empty }`: the file highlighted on the server with [Shiki](https://shiki.style) (`github-light-high-contrast` theme, so every token meets WCAG AA contrast on the code panel; language picked from the file extension, plain text if unknown). Files are cut at 200,000 characters (`truncated: true`). Responses are cached privately for 5 minutes (`cache-control: private, max-age=300`). Shiki escapes the code, and the response is JSON rather than `text/html`, so untrusted repo content is never rendered as a page.

| Status | Body |
| --- | --- |
| 400 | `That file request isn't valid.` |
| 404 | `File not found.` |
| 429 | `Too many requests from your network. Try again in N minutes.` (more than 60 requests from one IP in 10 minutes; `Retry-After` header in seconds) |
| 502 | The GitHub error message (rate limit or `Couldn't reach GitHub.`) |

Rate limits on all routes are kept in memory per server instance, so they reset on a cold start and each instance counts separately. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Docs

- [docs/AUDIT.md](docs/AUDIT.md): Lighthouse, accessibility, tests and coverage
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Vercel setup, smoke tests and rollback
- [docs/FAILURES.md](docs/FAILURES.md): failure and edge cases, and the sabotage switch
- [REFLECTION.md](REFLECTION.md): capstone reflection

## License

[MIT](LICENSE)
