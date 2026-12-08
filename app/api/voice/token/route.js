import { auth } from "@clerk/nextjs/server";
import {
  loadUserSnapshot,
  buildContextPrompt,
  SYSTEM_PROMPT,
} from "@/lib/chat/context";

export const runtime = "nodejs";

const MODEL = "models/gemini-3.1-flash-live-preview";
const VOICE = "Aoede";

const VOICE_INSTRUCTIONS = `

This conversation is happening over voice. Speak naturally:
- Short sentences, conversational tone, no markdown or lists.
- Round currency for speech: "around twelve thousand rupees" instead of "₹12,348.50".
- If the user asks for many numbers, give a summary first, then offer details.
- Pause after each idea so the user can interrupt.`;

export async function POST() {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  if (!process.env.GEMINI_API_KEY) {
    return new Response("Voice mode is not configured", { status: 503 });
  }

  let snapshot;
  try {
    snapshot = await loadUserSnapshot();
  } catch (e) {
    return new Response(e.message || "Failed to load context", {
      status: 500,
    });
  }

  const ctx = buildContextPrompt(snapshot);
  const systemInstruction = `${SYSTEM_PROMPT}\n\n--- USER SNAPSHOT ---\n${ctx}\n--- END SNAPSHOT ---${VOICE_INSTRUCTIONS}`;

  const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

  const tokenResp = await fetch(
    `https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${encodeURIComponent(
      process.env.GEMINI_API_KEY
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
      }),
    }
  );

  if (!tokenResp.ok) {
    const errBody = await tokenResp.text();
    console.error("Mint token failed:", tokenResp.status, errBody);
    return new Response(`Failed to mint voice token: ${errBody}`, {
      status: 502,
    });
  }

  const tokenData = await tokenResp.json();
  const token = tokenData?.name;
  if (!token) {
    return new Response("Token response missing 'name'", { status: 502 });
  }

  // Live API WebSocket uses camelCase per the official sample client.
  // NOTE: Do NOT set realtimeInputConfig in continuous mode — Gemini's default
  // VAD is well-tuned and overriding it tends to break speech detection.
  const setup = {
    setup: {
      model: MODEL,
      generationConfig: {
        responseModalities: ["AUDIO"],
        temperature: 1.0,
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: VOICE },
          },
        },
      },
      systemInstruction: { parts: [{ text: systemInstruction }] },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
  };

  return Response.json({ token, setup });
}
