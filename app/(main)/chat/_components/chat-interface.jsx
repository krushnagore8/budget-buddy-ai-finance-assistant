"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Trash2, Loader2, Bot, User, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { MessageContent } from "./message-content";
import { VoiceMode } from "./voice-mode";

const STORAGE_KEY = "budget-buddy-chat";

const SUGGESTIONS = [
  "How much did I spend this month?",
  "What's my biggest expense category?",
  "Am I on track with my budget?",
  "Show my recurring transactions.",
  "How does this month compare to last month?",
  "Where can I cut back to save more?",
];

export function ChatInterface({ hasAccounts }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const abortRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setMessages(JSON.parse(raw));
    } catch {}
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {}
  }, [messages]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending]);

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || pending) return;
    if (!hasAccounts) {
      toast.error("Add an account first so I can answer about your finances.");
      return;
    }

    const next = [
      ...messages,
      { role: "user", content },
      { role: "assistant", content: "" },
    ];
    setMessages(next);
    setInput("");
    setPending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(0, -1),
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const err = await res.text().catch(() => "");
        throw new Error(err || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((curr) => {
          const copy = curr.slice();
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = {
            ...last,
            content: (last.content || "") + chunk,
          };
          return copy;
        });
      }
    } catch (e) {
      if (e.name === "AbortError") {
        // Keep partial response.
      } else {
        toast.error(e.message || "Failed to get a reply");
        setMessages((curr) => {
          const copy = curr.slice();
          const last = copy[copy.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            return copy.slice(0, -1);
          }
          return copy;
        });
      }
    } finally {
      setPending(false);
      abortRef.current = null;
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const clear = () => {
    setMessages([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="relative flex h-full flex-col rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 shadow-sm">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="font-semibold text-gray-900">Budget Buddy AI</p>
            <p className="text-[11px] text-gray-500">
              Knows your accounts, transactions, and budget
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setVoiceOpen(true)}
            disabled={!hasAccounts}
            className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <Mic className="h-3.5 w-3.5" />
            Voice
          </Button>
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clear}
              className="text-gray-500 hover:text-rose-600"
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <VoiceMode open={voiceOpen} onClose={() => setVoiceOpen(false)} />

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 sm:px-6"
      >
        {messages.length === 0 ? (
          <Empty onSuggest={send} disabled={pending || !hasAccounts} />
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((m, i) => (
              <Bubble key={i} role={m.role} content={m.content} pending={pending && i === messages.length - 1} />
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-100 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={
              hasAccounts
                ? "Ask about your spending, budget, or anything else..."
                : "Add an account first to start chatting"
            }
            rows={1}
            disabled={!hasAccounts}
            className="flex-1 resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
            style={{ minHeight: 40, maxHeight: 160 }}
          />
          {pending ? (
            <Button
              onClick={stop}
              variant="outline"
              className="h-10 px-3 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              Stop
            </Button>
          ) : (
            <Button
              onClick={() => send()}
              disabled={!input.trim() || !hasAccounts}
              className="h-10 gap-2 bg-blue-600 hover:bg-blue-700"
            >
              <Send className="h-4 w-4" />
              Send
            </Button>
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-gray-400">
          Replies are AI-generated from your account data. Always double-check
          numbers before acting on them.
        </p>
      </div>
    </div>
  );
}

function Empty({ onSuggest, disabled }) {
  return (
    <div className="mx-auto max-w-2xl py-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 shadow-md">
        <Sparkles className="h-7 w-7 text-white" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900">
        Ask me anything about your money
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
        I have full visibility into your accounts, transactions, budget, and
        recurring payments. Try one of these to start:
      </p>
      <div className="mx-auto mt-6 grid gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onSuggest(s)}
            disabled={disabled}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-left text-sm text-gray-700 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function Bubble({ role, content, pending }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <div
        className={cn(
          "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full shadow-sm",
          isUser ? "bg-blue-600" : "bg-gradient-to-br from-blue-500 to-purple-600"
        )}
      >
        {isUser ? (
          <User className="h-4 w-4 text-white" />
        ) : (
          <Bot className="h-4 w-4 text-white" />
        )}
      </div>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm",
          isUser
            ? "rounded-tr-sm bg-blue-600 text-white"
            : "rounded-tl-sm border border-gray-200 bg-white"
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {content}
          </p>
        ) : content ? (
          <MessageContent text={content} />
        ) : pending ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Thinking...
          </div>
        ) : null}
      </div>
    </div>
  );
}
