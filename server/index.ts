/**
 * LINKR AI service (deployed on Railway).
 *
 * The only part of LINKR that calls Gemini. It runs as a long-lived Node server so
 * AI calls are not cut off by serverless time limits (Netlify functions stop at 10-26 s).
 *
 *   GET  /health                     -> { ok: true }
 *   POST /ai/match-students          -> business: rank students for an opportunity
 *   POST /ai/recommend-opportunities -> student: rank open opportunities
 *
 * The browser calls it directly with `Authorization: Bearer <Supabase access token>`.
 * Allowed browser origins come from ALLOWED_ORIGINS.
 *
 * Run locally:  npm run dev:api   (reads .env.local)
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { authenticate, matchStudents, recommendOpportunities, type HandlerResult } from "./handlers";
import { corsHeaders, parseAllowedOrigins } from "./cors";

const PORT = Number(process.env.PORT) || 4000;
const MAX_BODY_BYTES = 16 * 1024;
const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS);

const routes: Record<string, typeof matchStudents> = {
  "/ai/match-students": matchStudents,
  "/ai/recommend-opportunities": recommendOpportunities,
};

class BodyError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BodyError(413, "Request body is too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();
      if (!text) return resolve(undefined);
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new BodyError(400, "Invalid request."));
      }
    });
    req.on("error", reject);
  });
}

function send(res: ServerResponse, headers: Record<string, string>, result: HandlerResult) {
  res.writeHead(result.status, { ...headers, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(result.body));
}

const server = createServer(async (req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  const headers = corsHeaders(req.headers.origin, allowedOrigins);

  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, headers);
      res.end();
      return;
    }

    if (path === "/health" && req.method === "GET") {
      send(res, headers, { status: 200, body: { ok: true } });
      return;
    }

    const handler = routes[path];
    if (!handler) {
      send(res, headers, { status: 404, body: { error: "Not found." } });
      return;
    }
    if (req.method !== "POST") {
      send(res, { ...headers, Allow: "POST, OPTIONS" }, { status: 405, body: { error: "Method not allowed." } });
      return;
    }

    const auth = await authenticate(req.headers.authorization);
    if ("status" in auth) {
      send(res, headers, auth);
      return;
    }
    const body = await readJson(req);
    send(res, headers, await handler(auth.db, auth.user, body));
  } catch (err) {
    if (err instanceof BodyError) {
      send(res, headers, { status: err.status, body: { error: err.message } });
      return;
    }
    console.error("[ai-service]", err);
    if (!res.headersSent) send(res, headers, { status: 500, body: { error: "Something went wrong." } });
  }
});

server.listen(PORT, () => {
  console.log(`[ai-service] listening on :${PORT}`);
  if (allowedOrigins.length === 0) {
    console.warn("[ai-service] ALLOWED_ORIGINS is empty: browsers on other sites cannot call this service.");
  } else {
    console.log(`[ai-service] allowed origins: ${allowedOrigins.join(", ")}`);
  }
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
