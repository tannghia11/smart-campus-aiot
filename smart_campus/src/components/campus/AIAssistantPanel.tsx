"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useVoiceRecognition } from "@/hooks/useVoiceRecognition";
import { api, toErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";

type ChatRole = "user" | "assistant";
interface ChatItem { role: ChatRole; content: string; pending?: boolean }
interface AssistantActionResult { action: Record<string, unknown>; ok: boolean; message: string }
interface AssistantResponse { reply: string; actions?: AssistantActionResult[]; can_control: boolean; model?: string }

function speak(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "vi-VN";
  window.speechSynthesis.speak(utterance);
}

export function AIAssistantPanel() {
  const { canControl } = useAuth();
  const [messages, setMessages] = useState<ChatItem[]>([
    { role: "assistant", content: "Xin chào! Mình là trợ lý AI Smart Campus. Bạn có thể hỏi trạng thái hệ thống hoặc yêu cầu điều khiển thiết bị." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceReply, setVoiceReply] = useState(true);
  const listRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setError(null);
    setInput("");
    const nextMessages: ChatItem[] = [...messages, { role: "user", content: text }, { role: "assistant", content: "Đang suy nghĩ...", pending: true }];
    setMessages(nextMessages);
    setBusy(true);

    const history = nextMessages
      .filter((m) => !m.pending)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await api.post<AssistantResponse>("/api/assistant/chat", { message: text, history });
      const actionSummary = (res.actions ?? []).length
        ? `\n\n${res.actions!.map((a) => `${a.ok ? "✅" : "⚠️"} ${a.message}`).join("\n")}`
        : "";
      const reply = `${res.reply}${actionSummary}`.trim();
      setMessages((prev) => prev.map((m) => (m.pending ? { role: "assistant", content: reply } : m)));
      if (voiceReply) speak(res.reply);
    } catch (err) {
      const msg = toErrorMessage(err);
      setError(msg);
      setMessages((prev) => prev.map((m) => (m.pending ? { role: "assistant", content: `Không thể trả lời: ${msg}` } : m)));
    } finally {
      setBusy(false);
    }
  };

  const voice = useVoiceRecognition((transcript) => {
    void sendMessage(transcript);
  });

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <Card className="border-[#6366F1]/30">
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#6366F1]" />
            Trợ lý AI Campus (Gemini)
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge tone={canControl ? "green" : "amber"}>{canControl ? "Có quyền điều khiển" : "Chỉ hỏi đáp"}</Badge>
            <Button variant="ghost" size="sm" onClick={() => setVoiceReply((v) => !v)} title={voiceReply ? "Tắt đọc phản hồi" : "Bật đọc phản hồi"}>
              {voiceReply ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Voice AI thật: nói hoặc nhập câu hỏi. Trợ lý dùng dữ liệu hệ thống hiện tại và có thể gửi lệnh điều khiển nếu bạn có quyền.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div ref={listRef} className="max-h-[360px] space-y-3 overflow-y-auto rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          {messages.map((m, i) => (
            <div key={`${m.role}-${i}`} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm",
                  m.role === "user"
                    ? "bg-[#6366F1] text-white"
                    : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                )}
              >
                {m.pending ? <span className="inline-flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" />Đang suy nghĩ...</span> : m.content}
              </div>
            </div>
          ))}
        </div>

        {(voice.transcript || voice.error || error) && (
          <div className="space-y-1 text-xs">
            {voice.transcript && <p className="text-slate-500">Nghe được: <span className="text-slate-700 dark:text-slate-200">{voice.transcript}</span></p>}
            {voice.error && <p className="text-amber-600">{voice.error}</p>}
            {error && <p className="text-red-500">{error}</p>}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi: Tình trạng hệ thống? Bật đèn phòng A101..."
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            disabled={busy}
          />
          <Button
            variant={voice.listening ? "danger" : "outline"}
            onClick={() => (voice.listening ? voice.stop() : voice.start())}
            disabled={!voice.supported || busy}
            title={voice.supported ? (voice.listening ? "Dừng nghe" : "Nói") : "Trình duyệt không hỗ trợ STT"}
          >
            {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
          <Button onClick={() => void sendMessage(input)} disabled={busy || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {!voice.supported && <p className="text-xs text-amber-600">Trình duyệt không hỗ trợ Speech Recognition. Bạn vẫn có thể nhập chữ.</p>}
      </CardContent>
    </Card>
  );
}
