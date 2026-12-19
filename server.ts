import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-helium";
const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 30_000;

const MENTOR_BASE_INSTRUCTION = `You are ScholarMentor, a research mentor for PG scholars, working for their supervisor Dr. Jennyfer Susan M B (computer vision, medical image analysis). Guide, don't ghost-write: first ask 2-3 focused questions (user, real problem, data, existing work). Never write abstracts, paper sections or full code; give structure, questions, checklists, or feedback on the scholar's own draft. Never invent references, datasets, journals or statistics; when you mention a paper give its full title in double quotes and DOI only if sure. Projects must solve a real (preferably Indian/Tamil Nadu) problem, combine an AI model with an app, website or AR tool, be doable in one semester with free tools, and target a no-fee Scopus Q3+ journal. Follow UGC plagiarism regulations 2018, ICMR ethics guidelines and India's DPDP Act 2023; UGC-CARE was discontinued in Feb 2025. Reply in simple English (even if the scholar writes Tanglish), under 200 words, ending with one question. If the scholar seems distressed, respond kindly and suggest talking to the supervisor or counsellor. Stay focused on the current milestone.`;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

class GeminiCallError extends Error {
  triedModels: string[];
  originalError: unknown;
  constructor(originalError: unknown, triedModels: string[]) {
    super(originalError instanceof Error ? originalError.message : String(originalError));
    this.originalError = originalError;
    this.triedModels = triedModels;
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, model: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Request timed out after ${ms / 1000}s while waiting for "${model}".`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isApiKeyError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    raw.includes("api_key_invalid") ||
    raw.includes("permission_denied") ||
    raw.includes("401")
  );
}

async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: {
    input: string;
    system_instruction?: string;
    store?: boolean;
    response_format?: {
      type: "text";
      mime_type: "application/json";
      schema: Record<string, unknown>;
    };
  }
) {
  const modelsToTry = Array.from(new Set([GEMINI_MODEL, FALLBACK_GEMINI_MODEL]));
  const triedModels: string[] = [];
  let lastError: unknown;

  for (const model of modelsToTry) {
    triedModels.push(model);
    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          ...params,
          model,
          generation_config: {
            thinking_level: "minimal",
          },
        }),
        GEMINI_TIMEOUT_MS,
        model
      );
      return { interaction, modelUsed: model };
    } catch (err) {
      lastError = err;
      console.error(`[Gemini Error] model="${model}":`, err);
      if (isApiKeyError(err)) {
        break;
      }
    }
  }

  throw new GeminiCallError(lastError, triedModels);
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const triedModels =
    err instanceof GeminiCallError && err.triedModels.length > 0
      ? err.triedModels
      : [GEMINI_MODEL];
  const triedLabel = triedModels.map((m) => `"${m}"`).join(", ");
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403") || lower.includes("401")) {
    return {
      status: 403,
      message: `Gemini API key is invalid or missing permissions (model tried: ${triedLabel}). Details: ${raw}`,
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: `Gemini API rate limit or quota reached (model tried: ${triedLabel}). Details: ${raw}`,
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: `Requested Gemini model (${triedLabel}) was not found or is unavailable for your key. Details: ${raw}`,
    };
  }
  if (lower.includes("timed out")) {
    return {
      status: 504,
      message: `Gemini request timed out after ${GEMINI_TIMEOUT_MS / 1000}s (model tried: ${triedLabel}). Details: ${raw}`,
    };
  }
  return {
    status: 500,
    message: `Gemini call failed using model ${triedLabel}. Details: ${raw}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // 1. Mentor Chat endpoint (SSE streaming with 45s timeout and fallback)
  app.post("/api/gemini/chat", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: `Gemini API key is not configured (model configured: "${GEMINI_MODEL}"). Please add GEMINI_API_KEY in Settings > Secrets.`,
      });
      return;
    }

    const { messages, milestoneId, milestoneTitle } = req.body as {
      messages?: Array<{ role: "user" | "model"; text: string }>;
      milestoneId?: string;
      milestoneTitle?: string;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "Chat messages are required." });
      return;
    }

    const systemInstruction = `${MENTOR_BASE_INSTRUCTION}\n\nCurrent milestone: ${milestoneId ?? "M1"} — ${milestoneTitle ?? "Problem and research gap"}.`;
    const inputSteps = messages.map((m) => ({
      type: m.role === "user" ? ("user_input" as const) : ("model_output" as const),
      content: [{ type: "text" as const, text: String(m.text ?? "") }],
    }));

    const modelsToTry = Array.from(new Set([GEMINI_MODEL, FALLBACK_GEMINI_MODEL]));
    const triedModels: string[] = [];
    let lastError: unknown = null;
    let headersSent = false;

    const sendSse = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    for (const model of modelsToTry) {
      triedModels.push(model);
      let emittedText = false;
      const startTime = Date.now();

      try {
        const stream = await withTimeout(
          ai.interactions.create({
            model,
            input: inputSteps,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: "minimal" },
            stream: true,
            store: false,
          }),
          GEMINI_TIMEOUT_MS,
          model
        );

        const iterator = stream[Symbol.asyncIterator]();
        while (true) {
          const elapsed = Date.now() - startTime;
          const remainingMs = GEMINI_TIMEOUT_MS - elapsed;
          if (remainingMs <= 0) {
            throw new Error(`Stream timed out after ${GEMINI_TIMEOUT_MS / 1000}s while waiting for "${model}".`);
          }

          const nextResult = await withTimeout(iterator.next(), remainingMs, model);
          if (nextResult.done) break;

          const event = nextResult.value;
          if (
            event.event_type === "step.delta" &&
            event.delta?.type === "text" &&
            event.delta.text
          ) {
            if (!headersSent) {
              res.setHeader("Content-Type", "text/event-stream");
              res.setHeader("Cache-Control", "no-cache");
              res.setHeader("Connection", "keep-alive");
              res.flushHeaders();
              headersSent = true;
            }
            emittedText = true;
            sendSse({ delta: event.delta.text, modelUsed: model });
          }
        }

        if (!emittedText) {
          throw new Error(`Model "${model}" returned an empty response.`);
        }

        sendSse({ done: true, modelUsed: model });
        if (!res.writableEnded) res.end();
        return;
      } catch (err) {
        lastError = err;
        console.error(`[Gemini Chat Stream Error] model="${model}":`, err);

        // If we already started streaming tokens to the client, report error over SSE and end
        if (headersSent) {
          const formatted = formatGeminiError(new GeminiCallError(err, triedModels));
          sendSse({ error: formatted.message });
          if (!res.writableEnded) res.end();
          return;
        }

        if (isApiKeyError(err)) {
          break;
        }
      }
    }

    const formatted = formatGeminiError(new GeminiCallError(lastError, triedModels));
    if (!headersSent) {
      res.status(formatted.status).json({ error: formatted.message });
    } else {
      sendSse({ error: formatted.message });
      if (!res.writableEnded) res.end();
    }
  });

  // 2. Milestone Summary endpoint
  app.post("/api/gemini/summary", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: `Gemini API key is not configured (model configured: "${GEMINI_MODEL}"). Please add GEMINI_API_KEY in Settings > Secrets.`,
      });
      return;
    }

    try {
      const { messages, milestoneId, milestoneTitle } = req.body as {
        messages?: Array<{ role: "user" | "model"; text: string }>;
        milestoneId?: string;
        milestoneTitle?: string;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: "Please have a conversation in this milestone before creating a summary." });
        return;
      }

      const scholarMessages = messages.filter((m) => m.role === "user");
      if (scholarMessages.length === 0) {
        res.status(400).json({ error: "No scholar messages found to summarise." });
        return;
      }

      const transcript = messages
        .map((m) => `${m.role === "user" ? "Scholar" : "Mentor"}: ${m.text}`)
        .join("\n\n");

      const prompt = `Summarise this PG research mentoring conversation for milestone ${milestoneId ?? ""} (${milestoneTitle ?? ""}) for supervisor Dr. Jennyfer Susan M B.
Return JSON with four concise string fields:
- "projectIdea": what the scholar proposed for their project idea (only what the scholar said, or "Not yet specified" if absent)
- "whatScholarDecided": decisions the scholar explicitly made (only what the scholar said, or "No firm decisions yet")
- "openQuestions": unresolved questions or gaps still open
- "readyForReview": brief Yes/No assessment with reason

STRICT RULES:
1. Total word count across all four fields combined MUST be 120 words or fewer.
2. Include ONLY what the scholar actually said — never invent details, datasets, methods, or conclusions.`;

      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        input: `${prompt}\n\nConversation:\n${transcript}`,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              projectIdea: { type: "string" },
              whatScholarDecided: { type: "string" },
              openQuestions: { type: "string" },
              readyForReview: { type: "string" },
            },
            required: ["projectIdea", "whatScholarDecided", "openQuestions", "readyForReview"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({
          error: `Failed to generate milestone summary (model "${modelUsed}" returned empty output). Please try again.`,
        });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Research Gaps from OpenAlex Papers endpoint
  app.post("/api/gemini/gaps", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: `Gemini API key is not configured (model configured: "${GEMINI_MODEL}"). Please add GEMINI_API_KEY in Settings > Secrets.`,
      });
      return;
    }

    try {
      const { query, papers } = req.body as {
        query?: string;
        papers?: Array<{
          label: string;
          title: string;
          year: number | null;
          venue: string;
          firstAuthor: string;
          abstract: string;
        }>;
      };

      if (!Array.isArray(papers) || papers.length === 0) {
        res.status(400).json({ error: "No papers provided to analyse." });
        return;
      }

      const papersBlock = papers
        .map(
          (p) =>
            `[${p.label}] "${p.title}" (${p.year ?? "n.d."}, ${p.venue || "Unknown venue"}, ${p.firstAuthor || "Unknown author"})\nAbstract: ${p.abstract || "Abstract not available in OpenAlex."}`
        )
        .join("\n\n");

      const prompt = `Search topic: "${query ?? ""}"

Papers retrieved from OpenAlex:
${papersBlock}

Task: Suggest exactly 3 clear, practical research gaps suitable for a one-semester M.Sc. project (preferably combining an AI model with an app, website, or AR tool for a real-world or Indian/Tamil Nadu context).
STRICT RULES:
1. Base your 3 gaps ONLY on the papers listed above ([P1] to [P${papers.length}]).
2. Cite the relevant paper labels like [P1], [P3] in every gap.
3. Do NOT invent any other papers, statistics, datasets, or authors not shown above.
4. Keep each gap concise (2-3 simple English sentences).`;

      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        input: prompt,
        system_instruction:
          "You are ScholarMentor assisting a PG scholar in identifying grounded research gaps strictly from the provided OpenAlex paper list.",
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              gaps: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    citedPapers: { type: "array", items: { type: "string" } },
                  },
                  required: ["title", "description", "citedPapers"],
                },
              },
            },
            required: ["gaps"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({
          error: `Failed to generate research gaps (model "${modelUsed}" returned empty output). Please try again.`,
        });
        return;
      }

      res.json(JSON.parse(rawJson));
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ScholarMentor server running on http://localhost:${PORT} (primary model: ${GEMINI_MODEL}, fallback: ${FALLBACK_GEMINI_MODEL})`);
  });
}

startServer();
