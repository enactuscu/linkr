import { GoogleGenAI, Type } from "@google/genai";
import { geminiConfigured } from "@/lib/supabase/env";

export { geminiConfigured };
export const GEMINI_MODEL = () => process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Thrown for anything that goes wrong talking to Gemini. `message` is safe to show to users. */
export class GeminiError extends Error {
  constructor(message: string, public readonly detail?: unknown) {
    super(message);
    this.name = "GeminiError";
  }
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!geminiConfigured()) {
    throw new GeminiError("The Gemini API key is not configured (set GEMINI_API_KEY).");
  }
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
  return client;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new GeminiError("Gemini took too long to respond.")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

/**
 * Total time all attempts may take together. The AI routes have maxDuration = 60 s,
 * so this leaves room for the database reads/writes around the Gemini call.
 */
const DEFAULT_TOTAL_BUDGET_MS = 45_000;
/** Don't start a retry with less time than this left: it would only time out. */
const MIN_RETRY_MS = 8_000;
const RETRY_DELAY_MS = 800;

/**
 * Calls the Gemini API and returns parsed JSON. This is the single place in the
 * code base where the Gemini API is called.
 *
 * `totalBudgetMs` caps the time for ALL attempts combined (default 45 s), so the
 * request finishes, with a friendly error if need be, before the serverless
 * function is killed.
 */
export async function generateJson(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  totalBudgetMs?: number;
}): Promise<unknown> {
  const ai = getClient();
  const model = GEMINI_MODEL();
  const deadline = Date.now() + (opts.totalBudgetMs ?? DEFAULT_TOTAL_BUDGET_MS);

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (attempt > 0 && remaining < MIN_RETRY_MS) break;
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: opts.prompt,
          config: {
            systemInstruction: opts.system,
            responseMimeType: "application/json",
            responseSchema: opts.schema,
            temperature: 0.2,
          },
        }),
        remaining,
      );
      const text = response.text;
      if (!text) throw new GeminiError("Gemini returned an empty response.");
      return JSON.parse(text);
    } catch (err) {
      lastError = err;
      // retry once on transient problems (rate limit, overload, bad JSON), time permitting
      if (attempt === 0 && deadline - Date.now() >= MIN_RETRY_MS + RETRY_DELAY_MS) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
  }

  console.error("[gemini] request failed:", lastError);
  if (lastError instanceof GeminiError) throw lastError;
  throw new GeminiError("The Gemini request failed.", lastError);
}

/** JSON schema (Gemini "responseSchema" format) for a batch of match results. */
export const matchBatchSchema = {
  type: Type.OBJECT,
  properties: {
    matches: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: "The id of the candidate or opportunity being scored, copied exactly." },
          score: { type: Type.INTEGER, description: "Match score from 0 to 100." },
          explanation: { type: Type.STRING, description: "One or two sentences explaining the score." },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Up to 3 strongest matching points." },
          gaps: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Up to 2 gaps or weaknesses. May be empty." },
        },
        required: ["id", "score", "explanation", "strengths", "gaps"],
        propertyOrdering: ["id", "score", "explanation", "strengths", "gaps"],
      },
    },
  },
  required: ["matches"],
};
