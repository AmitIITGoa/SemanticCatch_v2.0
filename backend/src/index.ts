import "dotenv/config";
import crypto from "crypto";
import { createServer, IncomingMessage, ServerResponse } from "http";
import { createYoga } from "graphql-yoga";
import { schema } from "./graphql/schema";
import { cacheEngine } from "./lib/cache/engine";
import { defaultModel } from "./lib/groq";
import { ChatMessage } from "./lib/cache/types";
import {
  getUserFromAuthorization,
  type GraphQLContext,
} from "./lib/supabase/auth";

const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";

const yoga = createYoga<{}, GraphQLContext>({
  schema,

  context: async ({ request }) => ({
    user: await getUserFromAuthorization(
      request.headers.get("authorization")
    ),
  }),

  graphqlEndpoint: "/graphql",

  cors: {
    origin:
      CORS_ORIGIN === "*"
        ? "*"
        : CORS_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  },

  landingPage: false,
});

function setCorsHeaders(res: ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", CORS_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {}
) {
  setCorsHeaders(res);
  res.writeHead(status, {
    "Content-Type": "application/json",
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

async function handleOpenAICompatChat(req: IncomingMessage, res: ServerResponse) {
  try {
    const authorization = Array.isArray(req.headers.authorization)
      ? req.headers.authorization[0] ?? null
      : req.headers.authorization ?? null;
    const user = await getUserFromAuthorization(authorization);
    if (!user) {
      sendJson(res, 401, {
        error: {
          message: "Authentication required",
          type: "authentication_error",
        },
      });
      return;
    }

    const body = (await readJsonBody(req)) as {
      model?: string;
      messages?: ChatMessage[];
      temperature?: number;
      max_tokens?: number | null;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const model = (body.model ?? defaultModel()).trim();

    if (messages.length === 0) {
      sendJson(res, 400, {
        error: { message: "messages is required", type: "invalid_request_error" },
      });
      return;
    }

    const result = await cacheEngine.routeChatRequest({
      messages,
      model,
      temperature: body.temperature,
      maxTokens: body.max_tokens,
    });

    sendJson(
      res,
      200,
      {
        id: `chatcmpl-${crypto.randomUUID()}`,
        object: "chat.completion",
        created: Math.floor(Date.now() / 1000),
        model: result.model,
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: result.content },
            finish_reason: "stop",
          },
        ],
        usage: {
          prompt_tokens: result.tokensUsed.promptTokens,
          completion_tokens: result.tokensUsed.completionTokens,
          total_tokens: result.tokensUsed.totalTokens,
          saved_tokens: result.tokensSaved.totalTokens,
        },
      },
      {
        "X-Request-Id": result.requestId,
        "X-Cache-Status": result.path,
        "X-Cache-Similarity":
          result.similarityScore !== null
            ? result.similarityScore.toFixed(4)
            : "0.0000",
        "X-Cache-Namespace": result.namespace,
      }
    );
  } catch (err) {
    sendJson(res, 500, {
      error: { message: err instanceof Error ? err.message : "Proxy error" },
    });
  }
}

const server = createServer((req, res) => {
  const urlPath = (req.url ?? "/").split("?")[0];

  if (req.method === "OPTIONS") {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && urlPath === "/health") {
    sendJson(res, 200, { status: "ok", graphqlEndpoint: "/graphql" });
    return;
  }

  if (req.method === "POST" && urlPath === "/api/v1/chat/completions") {
    void handleOpenAICompatChat(req, res);
    return;
  }

  return yoga(req, res);
});

server.listen(PORT, () => {
  console.log(`SemanticCache GraphQL backend listening at http://localhost:${PORT}/graphql`);
  console.log(`OpenAI-compatible proxy available at http://localhost:${PORT}/api/v1/chat/completions`);
});
