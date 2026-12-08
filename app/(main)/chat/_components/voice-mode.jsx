"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  PhoneOff,
  Loader2,
  Volume2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Ephemeral tokens require the *Constrained* endpoint — the regular
// BidiGenerateContent only accepts API keys / OAuth.
const WS_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained";

const PLAYBACK_SAMPLE_RATE = 24000;

function base64ToInt16(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
}

function int16ToFloat32(int16) {
  const out = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    const s = int16[i];
    out[i] = s < 0 ? s / 0x8000 : s / 0x7fff;
  }
  return out;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      bytes.subarray(i, Math.min(i + chunk, bytes.length))
    );
  }
  return btoa(binary);
}

export function VoiceMode({ open, onClose }) {
  const [phase, setPhase] = useState("idle"); // idle | connecting | listening | speaking | error
  const [errorMsg, setErrorMsg] = useState("");
  const [inputLevel, setInputLevel] = useState(0);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState("");

  const wsRef = useRef(null);
  const captureCtxRef = useRef(null);
  const playCtxRef = useRef(null);
  const playHeadRef = useRef(0);
  const mediaStreamRef = useRef(null);
  const sourcesRef = useRef(new Set());
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const setupReadyRef = useRef(false);
  const pendingAudioRef = useRef([]);
  const setupTimerRef = useRef(null);

  const cleanup = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (setupTimerRef.current) clearTimeout(setupTimerRef.current);
    setupTimerRef.current = null;
    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {}
    });
    sourcesRef.current.clear();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    try {
      wsRef.current?.close();
    } catch {}
    wsRef.current = null;
    try {
      captureCtxRef.current?.close();
    } catch {}
    captureCtxRef.current = null;
    try {
      playCtxRef.current?.close();
    } catch {}
    playCtxRef.current = null;
    playHeadRef.current = 0;
    analyserRef.current = null;
    setupReadyRef.current = false;
    pendingAudioRef.current = [];
    setInputLevel(0);
  };

  const sendAudioChunk = (b64) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        realtimeInput: {
          audio: { data: b64, mimeType: "audio/pcm;rate=16000" },
        },
      })
    );
  };

  useEffect(() => {
    return () => cleanup();
  }, []);

  useEffect(() => {
    if (open && phase === "idle") {
      start();
    }
    if (!open) {
      cleanup();
      setPhase("idle");
    }
  }, [open]);

  const start = async () => {
    setErrorMsg("");
    setPhase("connecting");
    try {
      const tokenResp = await fetch("/api/voice/token", { method: "POST" });
      if (!tokenResp.ok) {
        const t = await tokenResp.text();
        throw new Error(t || `Token request failed (${tokenResp.status})`);
      }
      const { token, setup } = await tokenResp.json();

      // Use the picked device if any, else default. Plain `audio: true`
      // lets the browser pick — adding extra constraints can make Chrome
      // on macOS silently emit zeroed buffers.
      const audioConstraints = deviceId
        ? { deviceId: { exact: deviceId } }
        : true;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
      });
      mediaStreamRef.current = stream;

      const track = stream.getAudioTracks()[0];
      const settings = track?.getSettings ? track.getSettings() : null;

      // Refresh device list once we have permission (labels are populated).
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = all.filter((d) => d.kind === "audioinput");
        setDevices(audioInputs);
        if (!deviceId && settings?.deviceId) setDeviceId(settings.deviceId);
      } catch {}

      if (
        track?.label?.toLowerCase().includes("blackhole") ||
        track?.label?.toLowerCase().includes("loopback")
      ) {
        toast.warning(
          `Selected mic "${track.label}" is a virtual device. Pick a real microphone below.`
        );
      }

      const playCtx = new (window.AudioContext || window.webkitAudioContext)();
      playCtxRef.current = playCtx;
      if (playCtx.state === "suspended") await playCtx.resume();
      playHeadRef.current = playCtx.currentTime;

      const captureCtx = new (window.AudioContext ||
        window.webkitAudioContext)();
      captureCtxRef.current = captureCtx;
      if (captureCtx.state === "suspended") await captureCtx.resume();

      await captureCtx.audioWorklet.addModule("/voice-worklet.js");
      const source = captureCtx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(captureCtx, "capture-processor");
      const analyser = captureCtx.createAnalyser();
      analyser.fftSize = 512;
      analyserRef.current = analyser;
      source.connect(analyser);
      source.connect(node);
      // Web Audio is pull-based — without a path to destination, the graph
      // doesn't pump and the worklet receives silence. Route through a
      // zero-gain sink so we keep the graph alive without making sound.
      const muteSink = captureCtx.createGain();
      muteSink.gain.value = 0;
      node.connect(muteSink);
      muteSink.connect(captureCtx.destination);

      const ws = new WebSocket(
        `${WS_URL}?access_token=${encodeURIComponent(token)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify(setup));
        setupTimerRef.current = setTimeout(() => {
          if (!setupReadyRef.current) {
            setErrorMsg(
              "Model never confirmed setup. The voice model may not be available on this API key."
            );
            setPhase("error");
            try {
              ws.close();
            } catch {}
          }
        }, 10000);
      };

      ws.onmessage = async (ev) => {
        let data;
        try {
          if (typeof ev.data === "string") {
            data = JSON.parse(ev.data);
          } else if (ev.data instanceof Blob) {
            data = JSON.parse(await ev.data.text());
          } else {
            data = JSON.parse(new TextDecoder().decode(ev.data));
          }
        } catch {
          return;
        }

        if (
          data.setupComplete !== undefined ||
          data.setup_complete !== undefined
        ) {
          if (setupTimerRef.current) clearTimeout(setupTimerRef.current);
          setupTimerRef.current = null;
          setupReadyRef.current = true;
          for (const chunk of pendingAudioRef.current) sendAudioChunk(chunk);
          pendingAudioRef.current = [];
          setPhase("listening");
          runLevelMeter();
          return;
        }

        const sc = data.serverContent || data.server_content;
        if (!sc) return;

        if (sc.interrupted) {
          sourcesRef.current.forEach((s) => {
            try {
              s.stop();
            } catch {}
          });
          sourcesRef.current.clear();
          playHeadRef.current = playCtx.currentTime;
          setPhase("listening");
          return;
        }

        const parts = sc.modelTurn?.parts || sc.model_turn?.parts || [];
        for (const part of parts) {
          const inline = part.inlineData || part.inline_data;
          if (inline?.data) playPcm(inline.data);
        }

        if (sc.turnComplete || sc.turn_complete) {
          const pending = playHeadRef.current - playCtx.currentTime;
          window.setTimeout(
            () => {
              if (sourcesRef.current.size === 0) setPhase("listening");
            },
            Math.max(0, pending * 1000) + 100
          );
        }
      };

      ws.onclose = (ev) => {
        if (!ev.wasClean) {
          setErrorMsg(
            ev.reason || `Connection closed (${ev.code}).`
          );
          setPhase("error");
        }
      };

      node.port.onmessage = (msg) => {
        const b64 = arrayBufferToBase64(msg.data);
        if (!setupReadyRef.current) {
          pendingAudioRef.current.push(b64);
          if (pendingAudioRef.current.length > 50) pendingAudioRef.current.shift();
          return;
        }
        sendAudioChunk(b64);
      };
    } catch (e) {
      setErrorMsg(e.message || "Failed to start voice mode");
      setPhase("error");
      cleanup();
      if (e.name === "NotAllowedError") {
        toast.error("Microphone access denied");
      }
    }
  };

  const playPcm = (b64) => {
    const playCtx = playCtxRef.current;
    if (!playCtx) return;
    const int16 = base64ToInt16(b64);
    if (int16.length === 0) return;
    const float = int16ToFloat32(int16);
    const buffer = playCtx.createBuffer(1, float.length, PLAYBACK_SAMPLE_RATE);
    buffer.copyToChannel(float, 0);
    const src = playCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(playCtx.destination);
    const startAt = Math.max(playCtx.currentTime, playHeadRef.current);
    src.start(startAt);
    playHeadRef.current = startAt + buffer.duration;
    sourcesRef.current.add(src);
    src.onended = () => sourcesRef.current.delete(src);
    setPhase("speaking");
  };

  const runLevelMeter = () => {
    const a = analyserRef.current;
    if (!a) return;
    const data = new Uint8Array(a.fftSize);
    const tick = () => {
      if (!analyserRef.current) return;
      analyserRef.current.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      setInputLevel(Math.min(1, rms * 4));
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  };

  const handleClose = () => {
    cleanup();
    setPhase("idle");
    onClose?.();
  };

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 rounded-xl border border-gray-200 bg-white/95 p-6 backdrop-blur">
      <Orb phase={phase} level={inputLevel} />

      <div className="text-center">
        <p className="text-base font-semibold text-gray-900">
          {phase === "idle" && "Voice mode"}
          {phase === "connecting" && "Connecting..."}
          {phase === "listening" && "Listening — just talk"}
          {phase === "speaking" && "Speaking..."}
          {phase === "error" && "Voice unavailable"}
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-gray-600">
          {phase === "listening" &&
            "Ask about your spending, budget, or anything in your accounts. Talk over me to interrupt."}
          {phase === "speaking" && "Talk over me at any time to interrupt."}
          {phase === "connecting" &&
            "Setting up the secure voice connection..."}
          {phase === "error" && (
            <span className="inline-flex items-center gap-1 text-rose-600">
              <AlertCircle className="h-3.5 w-3.5" />
              {errorMsg}
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        {devices.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-gray-600">
            <Mic className="h-3.5 w-3.5" />
            Mic:
            <select
              value={deviceId}
              onChange={async (e) => {
                const newId = e.target.value;
                setDeviceId(newId);
                cleanup();
                setPhase("idle");
                // restart with new device
                requestAnimationFrame(() => start());
              }}
              className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs focus:border-blue-400 focus:outline-none"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Mic ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="flex items-center gap-3">
          {phase === "error" ? (
            <Button
              onClick={start}
              className="gap-2 bg-blue-600 hover:bg-blue-700"
            >
              <Mic className="h-4 w-4" />
              Try again
            </Button>
          ) : null}
          <Button
            onClick={handleClose}
            variant="outline"
            className="gap-2 border-rose-200 text-rose-700 hover:bg-rose-50"
          >
            <PhoneOff className="h-4 w-4" />
            End
          </Button>
        </div>
      </div>

      <p className="text-center text-[11px] text-gray-400">
        Audio is streamed securely to Gemini Live. Your account context is
        provided as part of the conversation.
      </p>
    </div>
  );
}

function Orb({ phase, level }) {
  const isSpeaking = phase === "speaking";
  const isListening = phase === "listening";
  const isConnecting = phase === "connecting";

  const ringScale = 1 + (isListening ? level * 0.4 : isSpeaking ? 0.25 : 0);

  return (
    <div className="relative flex h-40 w-40 items-center justify-center">
      <div
        className={cn(
          "absolute inset-0 rounded-full transition-transform duration-150",
          isSpeaking
            ? "bg-blue-500/20"
            : isListening
              ? "bg-emerald-500/20"
              : "bg-gray-300/30"
        )}
        style={{ transform: `scale(${ringScale})` }}
      />
      <div
        className={cn(
          "absolute inset-3 rounded-full",
          isSpeaking
            ? "bg-blue-500/30 animate-pulse"
            : isListening
              ? "bg-emerald-500/30"
              : "bg-gray-300/40"
        )}
      />
      <div
        className={cn(
          "relative flex h-24 w-24 items-center justify-center rounded-full text-white shadow-xl",
          isSpeaking
            ? "bg-gradient-to-br from-blue-500 to-purple-600"
            : isListening
              ? "bg-gradient-to-br from-emerald-500 to-blue-500"
              : "bg-gradient-to-br from-gray-400 to-gray-600"
        )}
      >
        {isConnecting ? (
          <Loader2 className="h-9 w-9 animate-spin" />
        ) : isSpeaking ? (
          <Volume2 className="h-9 w-9" />
        ) : isListening ? (
          <Mic className="h-9 w-9" />
        ) : (
          <Sparkles className="h-9 w-9" />
        )}
      </div>
    </div>
  );
}
