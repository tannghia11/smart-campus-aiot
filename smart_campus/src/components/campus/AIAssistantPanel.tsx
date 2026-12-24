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
import { Sticker } from "@/components/shared/Sticker";

type ChatRole = "user" | "assistant";
interface ChatItem {
  role: ChatRole;
  content: string;
  pending?: boolean;
  fallback?: boolean;
  fallbackReason?: string;
}
interface AssistantActionResult { action: Record<string, unknown>; ok: boolean; message: string }
interface AssistantResponse {
  reply: string;
  actions?: AssistantActionResult[];
  can_control: boolean;
  model?: string;
  fallback?: boolean;
  fallback_reason?: string;
}

/** Làm sạch markdown/emoji để giọng đọc chỉ đọc nội dung chữ. */
function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#*_`>|]/g, " ")
    .replace(/^\s*[-•]\s*/gm, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Chọn giọng đọc tiếng Việt: ưu tiên vi-VN, rồi lang bắt đầu bằng "vi", rồi tên có "vietnam". */
function pickVietnameseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => (v.lang || "").toLowerCase() === "vi-vn") ??
    voices.find((v) => (v.lang || "").toLowerCase().startsWith("vi")) ??
    voices.find((v) => /vietnam/i.test(v.name)) ??
    null
  );
}

/** Đọc văn bản bằng giọng tiếng Việt. Trả về false nếu máy không có giọng vi (tránh đọc "lớ lớ"). */
function speakVietnamese(text: string, cachedVoice: SpeechSynthesisVoice | null): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const clean = cleanForSpeech(text);
  if (!clean) return false;
  const voice = cachedVoice ?? pickVietnameseVoice();
  if (!voice) return false;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.voice = voice;
  utterance.lang = voice.lang || "vi-VN";
  utterance.rate = 0.98;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
  return true;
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
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const viVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  // Nạp danh sách giọng đọc (bất đồng bộ trên Chrome) và lắng nghe khi trình duyệt nạp xong
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const warm = () => {
      viVoiceRef.current = pickVietnameseVoice();
    };
    warm();
    window.speechSynthesis.addEventListener("voiceschanged", warm);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", warm);
  }, []);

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
        ? `\n\n${res.actions!.map((a) => `${a.ok ? "✓" : "!"} ${a.message}`).join("\n")}`
        : "";
      const reply = `${res.reply}${actionSummary}`.trim();
      setMessages((prev) =>
        prev.map((m) =>
          m.pending
            ? { role: "assistant", content: reply, fallback: !!res.fallback, fallbackReason: res.fallback_reason || "" }
            : m
        )
      );
      if (voiceReply) {
        const spoken = speakVietnamese(res.reply, viVoiceRef.current ?? pickVietnameseVoice());
        setTtsWarning(
          spoken
            ? null
            : "Máy chưa có giọng đọc tiếng Việt (ví dụ: Microsoft HoaiMy / Google Tiếng Việt). "
              + "Cài thêm trong Windows → Settings → Time & Language → Speech, hoặc dùng Chrome/Edge bản mới."
        );
      }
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
    <Card>
      <CardHeader className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0]">
              <Sticker name="robot" size={26} idle />
            </span>
            Trợ lý AI Campus (Gemini)
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge tone={canControl ? "green" : "amber"} dot>{canControl ? "Có quyền điều khiển" : "Chỉ hỏi đáp"}</Badge>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                const next = !voiceReply;
                setVoiceReply(next);
                if (!next) window.speechSynthesis?.cancel();
              }}
              title={voiceReply ? "Tắt đọc phản hồi" : "Bật đọc phản hồi"}
              aria-label={voiceReply ? "Tắt đọc phản hồi" : "Bật đọc phản hồi"}
              aria-pressed={voiceReply}
            >
              {voiceReply ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        <p className="text-xs font-medium text-[#6B6455]">
          Voice AI thật: nói hoặc nhập câu hỏi. Trợ lý dùng dữ liệu hệ thống hiện tại và có thể gửi lệnh điều khiển nếu bạn có quyền.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          ref={listRef}
          className="max-h-[380px] space-y-3 overflow-y-auto rounded-[12px] border border-[rgba(17,17,17,.12)] bg-[#FBF8F0] p-3"
        >
          {messages.map((m, i) => (
            <div key={`${m.role}-${i}`} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] space-y-1", m.role === "user" && "items-end")}>
                <div
                  className={cn(
                    "whitespace-pre-wrap rounded-[14px] px-3.5 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "rounded-br-[4px] bg-[#111111] font-semibold text-[#F2ECDC]"
                      : "rounded-bl-[4px] border border-[rgba(17,17,17,.12)] bg-white text-[#111111]"
                  )}
                >
                  {m.pending ? (
                    <span className="inline-flex items-center gap-2 text-[#6B6455]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Đang suy nghĩ...
                    </span>
                  ) : (
                    m.content
                  )}
                </div>
                {m.fallback && (
                  <p
                    className="px-1 text-[10.5px] font-bold uppercase tracking-wide text-[#6B6455]"
                    title={m.fallbackReason || "Gemini đang quá tải — nội dung tổng hợp từ dữ liệu hệ thống"}
                  >
                    Trả lời tạm — AI đang bận
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {(ttsWarning || voice.transcript || voice.error || error) && (
          <div className="space-y-1 text-xs">
            {ttsWarning && <p className="font-semibold text-[#8A2B1B]">{ttsWarning}</p>}
            {voice.transcript && (
              <p className="text-[#6B6455]">
                Nghe được: <span className="font-semibold text-[#4A4638]">{voice.transcript}</span>
              </p>
            )}
            {voice.error && <p className="font-semibold text-[#8A2B1B]">{voice.error}</p>}
            {error && <p className="font-semibold text-[#8A2B1B]">{error}</p>}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {[
            'Tình trạng hệ thống hiện tại?',
            'Vườn thông minh đang thế nào?',
            'Có cảnh báo nào chưa xử lý?',
            'Bật đèn phòng A101',
          ].map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => void sendMessage(q)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,17,17,.14)] bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#4A4638] transition-[transform,border-color,background-color] hover:-translate-y-0.5 hover:border-[#111111] hover:bg-[#FBF8F0] hover:text-[#111111] active:scale-[.97] disabled:opacity-50"
            >
              <Sticker name="bulb" size={14} />
              {q}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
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
            size="icon"
            className="h-11 w-11 shrink-0 rounded-full"
            onClick={() => (voice.listening ? voice.stop() : voice.start())}
            disabled={!voice.supported || busy}
            title={voice.supported ? (voice.listening ? "Dừng nghe" : "Nói") : "Trình duyệt không hỗ trợ STT"}
            aria-label={voice.listening ? "Dừng nghe" : "Nói"}
          >
            {voice.listening ? <MicOff className="h-4 w-4" /> : <Sticker name="robot" size={18} />}
          </Button>
          <Button
            className="h-11 w-11 shrink-0 rounded-full"
            size="icon"
            onClick={() => void sendMessage(input)}
            disabled={busy || !input.trim()}
            title="Gửi"
            aria-label="Gửi câu hỏi"
          >
            <Sticker name="chart" size={18} />
          </Button>
        </div>
        {voice.listening && (
          <div className="flex items-center gap-2 rounded-[12px] border border-[#0F6E6E]/40 bg-[#E4F1EF] px-3 py-2">
            <span className="text-[11.5px] font-extrabold text-[#0F6E6E]">Đang nghe…</span>
            <span className="flex h-5 items-end gap-1" aria-hidden>
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <span key={i} className="viz-voice-bar w-1 rounded-full bg-[#0F6E6E]" style={{ animationDelay: `${i * 0.1}s` }} />
              ))}
            </span>
          </div>
        )}
        {!voice.supported && (
          <p className="text-xs font-semibold text-[#8A2B1B]">
            Trình duyệt không hỗ trợ Speech Recognition. Bạn vẫn có thể nhập chữ.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
