import test from "node:test";
import assert from "node:assert/strict";
import {
  isReadOnlyServerlessRuntime,
  readLocalDb,
  writeLocalDb,
  readLocalUpload,
} from "../src/lib/store/local-store.ts";

test("isReadOnlyServerlessRuntime detects Vercel/Lambda environments", () => {
  const prevVercel = process.env.VERCEL;
  const prevVercelEnv = process.env.VERCEL_ENV;
  const prevLambda = process.env.AWS_LAMBDA_FUNCTION_NAME;

  try {
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    assert.equal(isReadOnlyServerlessRuntime(), false);

    process.env.VERCEL = "1";
    assert.equal(isReadOnlyServerlessRuntime(), true);
  } finally {
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    else delete process.env.VERCEL;
    if (prevVercelEnv !== undefined) process.env.VERCEL_ENV = prevVercelEnv;
    else delete process.env.VERCEL_ENV;
    if (prevLambda !== undefined) process.env.AWS_LAMBDA_FUNCTION_NAME = prevLambda;
    else delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  }
});

test("readLocalDb and readLocalUpload do not attempt mkdir in Vercel read-only mode", () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const db = readLocalDb();
    assert.ok(Array.isArray(db.users));
    assert.ok(Array.isArray(db.projects));
    assert.equal(readLocalUpload("avatars/nonexistent.png"), null);

    assert.throws(
      () => writeLocalDb(db),
      /read-only serverless environment/i,
    );
  } finally {
    if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
    else delete process.env.VERCEL;
  }
});
