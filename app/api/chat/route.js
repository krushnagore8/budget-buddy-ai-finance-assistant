import { GoogleGenerativeAI } from "@google/generative-ai";
import { auth } from "@clerk/nextjs/server";
import {
  loadUserSnapshot,
  buildContextPrompt,
  SYSTEM_PROMPT,
} from "@/lib/chat/context";

export const runtime = "nodejs";

export async function POST(req) {
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (!process.env.GEMINI_API_KEY) {
    return new Response("Chat is not configured", { status: 503 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const messages = Array.isArray(body?.messages) ? body.messages : null;
  if (!messages || messages.length === 0) {
    return new Response("messages required", { status: 400 });
  }

  let snapshot;
  try {
    snapshot = await loadUserSnapshot();
  } catch (e) {
    return new Response(e.message || "Failed to load context", { status: 500 });
  }

  const contextBlock = buildContextPrompt(snapshot);
  const systemInstruction = `${SYSTEM_PROMPT}\n\n--- USER SNAPSHOT ---\n${contextBlock}\n--- END SNAPSHOT ---`;

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    systemInstruction,
  });

  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || typeof last.content !== "string") {
    return new Response("Last message must be from user", { status: 400 });
  }

  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content || "") }],
  }));

  const chat = model.startChat({ history });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const result = await chat.sendMessageStream(last.content);
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch (e) {
        const msg = e?.message || "Something went wrong";
        const friendly = msg.includes("429")
          ? "I've hit the AI rate limit for now. Please try again in a minute."
          : msg.includes("404")
            ? "The AI model isn't available on this API key. Try a different model."
            : `Sorry — ${msg}`;
        controller.enqueue(encoder.encode(`\n\n${friendly}`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
