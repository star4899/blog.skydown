import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const args = process.argv.slice(2);
const [command] = args;
const production =
  (command === "build" || command === "start") &&
  process.env.DB_ENV !== "development";
const environmentFile = production ? "env/.env.production" : "env/.env.local";

const env = {};
for (const file of ["env/.env", environmentFile]) {
  try {
    Object.assign(env, parseEnv(readFileSync(file, "utf8")));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

// Keep Next's default root env files out of the environment.
const nextEnv = { ...env, ...process.env, __NEXT_PROCESSED_ENV: "true" };
delete nextEnv.SUPABASE_DIRECT_URL;

const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", ...args],
  {
    stdio: "inherit",
    env: nextEnv,
  },
);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
