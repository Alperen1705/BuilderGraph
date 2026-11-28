import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("EN and TR localization dictionaries have 100% key parity", () => {
  const en = JSON.parse(fs.readFileSync(path.join(ROOT, "src/locales/en.json"), "utf8"));
  const tr = JSON.parse(fs.readFileSync(path.join(ROOT, "src/locales/tr.json"), "utf8"));
  const flatten = (obj, prefix = "") =>
    Object.entries(obj)
      .flatMap(([k, v]) =>
        v && typeof v === "object" && !Array.isArray(v)
          ? flatten(v, prefix ? `${prefix}.${k}` : k)
          : [prefix ? `${prefix}.${k}` : k],
      )
      .sort();
  assert.deepEqual(flatten(en), flatten(tr));
});

test("Gitignore excludes sensitive environment and local database files", () => {
  const gi = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  for (const entry of [".env", ".local-data", "node_modules", ".next"]) {
    assert.ok(gi.includes(entry), `.gitignore must exclude ${entry}`);
  }
});

test("Environment template .env.example exists and contains no real secrets", () => {
  const envEx = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
  assert.ok(envEx.includes("NEXT_PUBLIC_SOLANA_NETWORK=devnet"));
  assert.ok(!envEx.includes("ghp_"), ".env.example must not contain real GitHub tokens");
});
