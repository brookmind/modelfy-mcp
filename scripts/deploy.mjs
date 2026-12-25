// `wrangler deploy` with the commit it deploys written into the code, so `/health` can name it.
// Takes wrangler's own arguments, such as `--env dev`.
import { execFileSync, spawnSync } from "node:child_process";

const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const run = spawnSync(
  "npx",
  [
    "wrangler",
    "deploy",
    "--define",
    `__COMMIT__:"${commit}"`,
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
process.exit(run.status ?? 1);
