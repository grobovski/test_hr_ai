import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = fileURLToPath(new URL(".", import.meta.url));

async function withServer(run) {
  const port = 3100 + Math.floor(Math.random() * 500);
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 20; i++) {
      try {
        await fetch(`http://127.0.0.1:${port}/`);
        break;
      } catch {
        await delay(50);
      }
    }
    await run(port);
  } finally {
    child.kill("SIGTERM");
  }
}

async function post(port, body, raw = false) {
  const response = await fetch(`http://127.0.0.1:${port}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

test("сбой модели даёт ручной разбор без черновика", async () => {
  await withServer(async (port) => {
    for (const text of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
      const failed = await post(port, { text });
      assert.equal(failed.status, 200, text);
      assert.deepEqual(failed.body, { status: "manual_review", topic: null, draft: null });
    }
  });
});
