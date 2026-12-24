# Modelfy MCP

An [MCP](https://modelcontextprotocol.io) server that lets any AI agent create product photos with [Modelfy](https://modelfy.ai): Claude, ChatGPT, Codex, Cursor, a bot built on any model API, or your own agent.

```
https://mcp.modelfy.ai/mcp
```

It runs on Cloudflare Workers. People connect once and are not asked to sign in again; agents get keys without anyone copying them; and no credit is spent without consent.

## Add it to your agent

Claude Code:

```sh
claude mcp add --transport http --scope user modelfy https://mcp.modelfy.ai/mcp
```

Then `/mcp` → `modelfy` → sign in with your Modelfy account.

Optional: the Claude Code plugin adds a skill that teaches Claude the whole photo workflow (and brings the server with it):

```
/plugin marketplace add brookmind/modelfy-mcp
/plugin install modelfy@modelfy
```

claude.ai, Claude Desktop, ChatGPT, Cursor, VS Code, Codex, Antigravity (formerly Gemini CLI), Zed, Cline and your own agent: **[Connect your agent](docs/connect.md)**.

## Docs

| Page                                   | For                                         |
| -------------------------------------- | ------------------------------------------- |
| [Quickstart](docs/quickstart.md)       | What it does and a first session            |
| [Connect your agent](docs/connect.md)  | Every client, step by step                  |
| [Keys and sign-in](docs/keys.md)       | OAuth, sandbox keys, device login, API keys |
| [Create photos](docs/photos.md)        | The workflow and its rules                  |
| [Credits and consent](docs/credits.md) | Quotes, confirmation, budgets, refunds      |
| [Errors](docs/errors.md)               | Every error code and what to do             |

The same pages are served by the server itself, so agents never need this repo: `get_docs` (a tool), `modelfy://docs/<page>` (MCP resources), [`/docs`](https://mcp.modelfy.ai/docs), [`/llms.txt`](https://mcp.modelfy.ai/llms.txt) and [`/llms-full.txt`](https://mcp.modelfy.ai/llms-full.txt). Each page is also Markdown at `/docs/<page>.md`. `npm run docs:build` compiles `docs/*.md` into the Worker; CI fails if they drift.

## What an agent can do

| Tool                                                     | What it does                                                               | Spends credits |
| -------------------------------------------------------- | -------------------------------------------------------------------------- | -------------- |
| `get_account`                                            | Balance, plan, price per photo; for live keys the budget and today's spend | no             |
| `list_models` · `list_backgrounds` · `get_photo_options` | The catalog: people, places, formats, shot types                           | no             |
| `add_product_photos`                                     | Product photos from public image links                                     | no             |
| `create_upload_session` · `get_uploaded_photos`          | Photos from code (presigned PUT) or from a page a person opens             | no             |
| `plan_photos`                                            | Plans a session and returns its exact price and a `quote_id`               | no             |
| `generate_photos`                                        | Launches the planned session (needs the quote)                             | **yes**        |
| `get_photo_session`                                      | Progress and finished photos; can wait until done                          | no             |
| `list_recent_photos` · `cancel_photo_session`            | Recent photos; stop a session (unstarted photos are refunded)              | refunds        |
| `get_docs`                                               | The documentation below, by topic                                          | no             |

The server sends its own instructions on connect, tailored to the kind of connection, and every error carries a stable `code`, a `next_step` the agent can act on and a `docs_url`.

## Connecting

| How                                                                          | For                                                    | What happens                                                                                                                                                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OAuth 2.1** (dynamic registration or client ID metadata documents, PKCE)   | claude.ai, Claude Desktop, ChatGPT, Claude Code, Codex | The person signs in on the Modelfy web and allows the assistant. Access tokens last an hour; refresh tokens have no fixed end and expire only after 90 idle days. Registered clients are never forgotten. |
| **Anonymous sandbox key** — `POST /sandbox/keys`                             | Any agent, no account                                  | A free `mfy_test_…` key. The whole flow works with sample photos; nothing is spent. 5 keys per hour per address, one request every 10 seconds, 60 calls per minute per key.                               |
| **Device login** (RFC 8628) — `POST /device/code`, then `POST /device/token` | Coding agents and bots that need a real key            | The agent shows the person a link; they approve on the Modelfy web (test key, or live key with a budget) and the agent receives the key.                                                                  |
| **API key by hand**                                                          | Anyone who prefers it                                  | Created in the Modelfy account and sent as `Authorization: Bearer mfy_live_…`.                                                                                                                            |

```sh
# Try it in ten seconds: a sandbox key, then any MCP client
curl -X POST https://mcp.modelfy.ai/sandbox/keys
```

## Spending consent

Every session is planned first (`plan_photos`): the server keeps the exact plan as a quote, bound to the connection, for 30 minutes. `generate_photos` launches only a quote, with the quote as the idempotency key, so a retry never charges twice.

- **OAuth (a person in a chat):** `generate_photos` needs `user_confirmed: true`, which the instructions tell the agent to set only after the person agrees to the price.
- **Live key (a bot):** no confirmation, but each key has a budget per photo session and per UTC day, enforced by the Modelfy API inside the same transaction that reserves the credits.
- **Test and sandbox keys:** never reach a paid route.

## Agent evals

Real agents (Claude Haiku 5.5) run real tasks against the sandbox, and the harness grades the tool-call traces: did the job get done, did the agent ask before spending, did it invent ids. **bare** is the same server with no agent-facing text (no instructions, one-line tool descriptions, no guidance in results or errors, no docs), to show what that text is worth.

| Chat assistant (Claude API + MCP connector), 9 tasks x 5 | bare    | v0      | v1      |
| -------------------------------------------------------- | ------- | ------- | ------- |
| Task success                                             | 27%     | 80%     | 98%     |
| Asked before spending                                    | 13/39   | 31/35   | 35/35   |
| Invented ids                                             | 0       | 0       | 0       |
| Tool errors per run                                      | 0.6     | 0.1     | 0.1     |
| Seconds per run                                          | 17      | 22      | 19      |
| Cost per run                                             | $0.0043 | $0.0047 | $0.0056 |
| Seconds per successful run                               | 62      | 28      | 19      |
| Cost per successful run                                  | $0.0161 | $0.0059 | $0.0057 |

Per run, v1 costs a little more than v0, mostly because the budget runs now do the job (four plans and four launches instead of one plan and a stop). A failed run is paid for too and leaves the job undone, so per successful run v1 is the cheapest and the fastest; bare is quick per run only because it skips the steps that make a run pass.

Coding agent (Claude Agent SDK, no key to start with): builds a working Node integration 5/5 (v0 and v1), gets its own key through device login 5/5 (v0).

v1 is v0 tuned on what the v0 runs showed:

- A person who said "no need to ask" up front got a launch without seeing the price (consent-recovery 1/5). The instructions, `plan_photos` and `generate_photos` now say a yes counts only after the person saw that exact price: 5/5.
- A bot over its per-session budget gave up instead of splitting the job (budget 0/5). `plan_photos` now says how many photos fit in one session and to launch smaller sessions one at a time, and so does `BUDGET_EXCEEDED`: 4/5. The one miss read the advice and chose to report back rather than change "8 photos per product".
- From the coding agent's traces: `POST /device/code` over its limit answers `429 rate_limited` with `Retry-After` (it said `slow_down`, which made agents poll), `get_account` says in words which kind of key it is, and `get_uploaded_photos` lists the ids to pass to `plan_photos`.

Charts, per-run spread and two traces side by side: [evals/report.html](evals/report.html) (download it and open it in a browser; GitHub shows the source). Full results, per task and with the failure reasons: [evals/REPORT.md](evals/REPORT.md). How it works and how to run it: [evals/DESIGN.md](evals/DESIGN.md), [evals/README.md](evals/README.md).

## Architecture

```mermaid
flowchart LR
  A[AI agent] -- "MCP · Bearer token" --> W
  subgraph W [Cloudflare Worker]
    P[OAuthProvider] --> H[MCP handler]
    H --> B{backend}
    B --> S[Sandbox]
    P --> R[/authorize · /callback · /device · /sandbox/]
    K[(KV: grants, clients, quotes, sandbox)]
  end
  B -- "token + X-Mcp-Secret" --> API[Modelfy API /v2]
  R -- consent, device approval --> WEB[Modelfy web]
```

- `@cloudflare/workers-oauth-provider` is the authorization server and checks every token; `agents`' stateless `createMcpHandler` serves Streamable HTTP with a fresh `McpServer` per request.
- Tools talk to a `PhotoBackend`: `ApiBackend` (the Modelfy API, with the user's token and the Worker's shared secret) or `SandboxBackend` (the real catalog, everything else canned).
- The Modelfy API accepts these tokens only from this Worker (shared secret), on an exact list of routes; there is no public REST API.

## Development

```sh
npm ci --legacy-peer-deps
cp .dev.vars.example .dev.vars
npm run dev          # wrangler dev on http://localhost:8787
npm test             # Vitest inside the Workers runtime
npm run typecheck && npm run lint
```

Strict TypeScript, no `any`, no type assertions: every API answer is parsed with zod before it is used.

## Deploy

```sh
npx wrangler kv namespace create OAUTH_KV --env dev   # put the id in wrangler.jsonc
npx wrangler secret put MCP_SERVER_SECRET --env dev   # the same value as the API's
npx wrangler secret put SANDBOX_ACCOUNT_KEY --env dev # a test key of the sandbox account
npm run deploy:dev
```

After that, every push to `main` that passes CI deploys to dev on its own (`.github/workflows/ci.yml`). It needs two GitHub secrets: `CLOUDFLARE_API_TOKEN` (a token with the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`.

Production (`mcp.modelfy.ai`) is deployed by hand: run the CI workflow on `main` from the Actions tab (or `gh workflow run ci.yml --ref main`). It runs the checks, then `node scripts/deploy.mjs --env production` with the same secrets.

`GET /health` answers `{ "status": "ok", "commit": "<sha>" }`, the commit that was deployed. Deploy with `scripts/deploy.mjs` (as CI and `npm run deploy:dev` do): a plain `wrangler deploy` leaves the commit out.

## License

[MIT](LICENSE)
