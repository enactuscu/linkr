/**
 * Tests for the Railway AI service WITHOUT any external credentials:
 * CORS rules, routing, request checks and auth rejection.
 * (The matching logic itself is covered by tests/matching.test.ts.)
 *
 * Run with:  npm run test:api
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { corsHeaders, isAllowedOrigin, parseAllowedOrigins } from "../server/cors";

let passed = 0;
let failed = 0;
async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log("  ✓ " + name);
  } catch (e: any) {
    failed++;
    console.log("  ✗ " + name + "\n      " + (e?.message ?? e));
  }
}

function startServer(port: number, env: Record<string, string>): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
      env: { ...process.env, PORT: String(port), ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const timer = setTimeout(() => reject(new Error("server did not start")), 15_000);
    child.stdout!.on("data", (d) => {
      if (String(d).includes("listening")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on("exit", (code) => reject(new Error(`server exited with ${code}`)));
  });
}

const ORIGINS = "https://linkr.netlify.app, https://*--linkr.netlify.app, http://localhost:3000/";

async function main() {
  console.log("CORS rules");
  const allowed = parseAllowedOrigins(ORIGINS);

  await test("parses the list, trimming spaces and trailing slashes", () => {
    assert.deepEqual(allowed, ["https://linkr.netlify.app", "https://*--linkr.netlify.app", "http://localhost:3000"]);
  });
  await test("exact origins are allowed", () => {
    assert.ok(isAllowedOrigin("https://linkr.netlify.app", allowed));
    assert.ok(isAllowedOrigin("http://localhost:3000", allowed));
  });
  await test("deploy-preview wildcard matches one label only", () => {
    assert.ok(isAllowedOrigin("https://deploy-preview-12--linkr.netlify.app", allowed));
    assert.ok(!isAllowedOrigin("https://a.b--linkr.netlify.app", allowed));
    assert.ok(!isAllowedOrigin("https://x--linkr.netlify.app.evil.com", allowed));
  });
  await test("other origins are refused (no Allow-Origin header)", () => {
    assert.ok(!isAllowedOrigin("https://evil.com", allowed));
    assert.ok(!isAllowedOrigin("https://linkr.netlify.app.evil.com", allowed));
    assert.ok(!isAllowedOrigin(undefined, allowed));
    assert.equal(corsHeaders("https://evil.com", allowed)["Access-Control-Allow-Origin"], undefined);
    assert.equal(corsHeaders("https://linkr.netlify.app", allowed)["Access-Control-Allow-Origin"], "https://linkr.netlify.app");
  });
  await test("an empty list allows nothing", () => {
    assert.deepEqual(parseAllowedOrigins(""), []);
    assert.ok(!isAllowedOrigin("http://localhost:3000", []));
  });

  console.log("\nHTTP service");
  const configured = await startServer(4511, {
    ALLOWED_ORIGINS: ORIGINS,
    NEXT_PUBLIC_SUPABASE_URL: "https://test-project.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "",
    GEMINI_API_KEY: "",
  });
  const unconfigured = await startServer(4512, {
    ALLOWED_ORIGINS: ORIGINS,
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  });
  const base = "http://localhost:4511";

  try {
    await test("GET /health returns ok", async () => {
      const res = await fetch(`${base}/health`);
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true });
    });

    await test("preflight from the Netlify site is allowed", async () => {
      const res = await fetch(`${base}/ai/match-students`, {
        method: "OPTIONS",
        headers: { Origin: "https://linkr.netlify.app", "Access-Control-Request-Method": "POST" },
      });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get("access-control-allow-origin"), "https://linkr.netlify.app");
      assert.match(res.headers.get("access-control-allow-headers") ?? "", /Authorization/);
    });

    await test("preflight from another site gets no CORS headers", async () => {
      const res = await fetch(`${base}/ai/match-students`, {
        method: "OPTIONS",
        headers: { Origin: "https://evil.com", "Access-Control-Request-Method": "POST" },
      });
      assert.equal(res.headers.get("access-control-allow-origin"), null);
    });

    await test("POST without a token is rejected with 401", async () => {
      for (const path of ["/ai/match-students", "/ai/recommend-opportunities"]) {
        const res = await fetch(`${base}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: "https://linkr.netlify.app" },
          body: "{}",
        });
        assert.equal(res.status, 401, path);
        assert.equal(res.headers.get("access-control-allow-origin"), "https://linkr.netlify.app", "errors carry CORS headers");
      }
    });

    await test("malformed Authorization header is rejected with 401", async () => {
      const res = await fetch(`${base}/ai/match-students`, { method: "POST", headers: { Authorization: "Token abc" } });
      assert.equal(res.status, 401);
    });

    await test("wrong method gets 405, unknown path gets 404", async () => {
      assert.equal((await fetch(`${base}/ai/match-students`)).status, 405);
      assert.equal((await fetch(`${base}/nope`)).status, 404);
    });

    await test("without Supabase settings the service answers 503", async () => {
      const res = await fetch("http://localhost:4512/ai/recommend-opportunities", {
        method: "POST",
        headers: { Authorization: "Bearer x" },
      });
      assert.equal(res.status, 503);
    });
  } finally {
    configured.kill();
    unconfigured.kill();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
