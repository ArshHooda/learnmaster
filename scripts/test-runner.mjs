import { spawnSync } from "node:child_process";

// Node 24 supports test-file globs itself. No POSIX-only environment
// assignment, shell expansion, or tsx CLI IPC server needed on Windows.
const [mode, ...args] = process.argv.slice(2);
if (mode !== "all" && mode !== "files") throw new Error("Expected test-runner mode: all or files");
const files = mode === "all" ? [...args, "tests/*.test.ts", "tests/*.test.tsx"] : args;
const run = spawnSync(process.execPath, [
	"--import", "tsx", "--import", "./tests/helpers/short-element-diffs.mjs", "--test", ...files,
], { env: { ...process.env, NODE_ENV: "test" }, stdio: "inherit" });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
