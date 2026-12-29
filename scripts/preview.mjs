import { execFileSync } from "node:child_process"
import { createServer } from "node:http"
import { resolve } from "node:path"
import handler from "serve-handler"

// Serve only the dedicated preview build, never public/ or the repository root.
const output = ".quartz-cache/preview"
execFileSync(process.execPath, ["quartz/bootstrap-cli.mjs", "build", "--output", output], {
  stdio: "inherit",
  env: { ...process.env, BURYOSHAKI_PREVIEW: "1" },
})
const server = createServer((req, res) =>
  handler(req, res, { public: resolve(output), directoryListing: false }),
)
server.listen(8056, "127.0.0.1", () => console.log("http://127.0.0.1:8056/  (Ctrl+C to stop)"))
