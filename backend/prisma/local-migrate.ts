import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { localDatabaseUrl } from "./local-target.ts";

const [action, confirmation] = process.argv.slice(2);
let databaseUrl: string;
let args: string[];

if (action === "test") {
  databaseUrl = localDatabaseUrl("test", process.env.TEST_DATABASE_URL);
  args = ["migrate", "deploy"];
} else if (
  action === "reset-dev" &&
  confirmation === "--confirm-eventcraft-dev" &&
  process.env.NODE_ENV === "development"
) {
  databaseUrl = localDatabaseUrl("dev", process.env.DATABASE_URL);
  args = ["migrate", "reset", "--force"];
} else {
  throw new Error(
    "Reset requires NODE_ENV=development and --confirm-eventcraft-dev.",
  );
}

const manifestPath = createRequire(import.meta.url).resolve(
  "prisma/package.json",
);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
  bin: { prisma: string };
};
const cliPath = resolve(dirname(manifestPath), manifest.bin.prisma);
const result = spawnSync(process.execPath, [cliPath, ...args], {
  env: { ...process.env, DATABASE_URL: databaseUrl },
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
