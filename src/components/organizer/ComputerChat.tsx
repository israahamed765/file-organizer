"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/context/LanguageContext";
import { translate } from "@/i18n";
import type { ScanResult } from "@/types/organizer";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

const PROMPTS = ["chat.qForgotten", "chat.qPlaces", "chat.qThreat"] as const;
const WELCOME = new Set([translate("ar", "chat.welcome"), translate("en", "chat.welcome")]);

export function ComputerChat({ scan, status }: { scan: ScanResult | null; status?: string }) {
  const { t, locale } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const welcome = t("chat.welcome");
    setMessages((current) => {
      if (current.length === 0) return [{ role: "assistant", text: welcome }];
      if (current[0]?.role === "assistant" && WELCOME.has(current[0].text)) {
        return [{ role: "assistant", text: welcome }, ...current.slice(1)];
      }
      return current;
    });
  }, [t]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, waiting]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || waiting) return;
    setMessages((current) => [...current, { role: "user", text: trimmed }]);
    setDraft("");
    setWaiting(true);
    try {
      const res = await fetch("/api/files/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, locale, scan }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Chat failed");
      setMessages((current) => [...current, { role: "assistant", text: String(data.reply) }]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", text: t("chat.error") }]);
    } finally {
      setWaiting(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  const thread = messages.filter((message, index) => !(index === 0 && message.role === "assistant" && WELCOME.has(message.text)));
  const caption = status || messages[0]?.text || t("chat.welcome");

  return (
    <section id="chat" className="mt-4 glass-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">{t("chat.title")}</h2>
          <MessageCircle className="h-4 w-4 text-teal-600" />
        </div>
        <div className="flex flex-wrap gap-2">
          {PROMPTS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={waiting}
              onClick={() => void send(t(key))}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50"
            >
              {t(key)}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-slate-500">{caption}</p>

      {thread.length > 0 && (
        <div ref={listRef} className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3">
          {thread.map((message, index) => (
            <p
              key={`${message.role}-${index}`}
              className={
                message.role === "user"
                  ? "ms-8 whitespace-pre-wrap rounded-2xl bg-slate-900 px-3 py-2 text-sm leading-6 text-white"
                  : "me-8 whitespace-pre-wrap rounded-2xl bg-white px-3 py-2 text-sm leading-6 text-slate-700"
              }
            >
              {message.text}
            </p>
          ))}
          {waiting && (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t("chat.thinking")}
            </p>
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t("chat.placeholder")}
          maxLength={500}
          className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none ring-teal-500 focus:ring-2"
        />
        <Button type="submit" disabled={waiting || !draft.trim()}>
          {waiting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("chat.send")}
        </Button>
      </form>
    </section>
  );
}
