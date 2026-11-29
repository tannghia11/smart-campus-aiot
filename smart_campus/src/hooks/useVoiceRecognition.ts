'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface VoiceAlternative {
  transcript: string;
}

interface VoiceResult {
  isFinal: boolean;
  length: number;
  [index: number]: VoiceAlternative;
}

interface VoiceResultList {
  length: number;
  [index: number]: VoiceResult;
}

interface VoiceResultEvent extends Event {
  resultIndex: number;
  results: VoiceResultList;
}

interface VoiceErrorEvent extends Event {
  error: string;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: VoiceResultEvent) => void) | null;
  onerror: ((event: VoiceErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const candidate = window as Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

function errorMessage(code: string): string {
  if (code === 'not-allowed' || code === 'service-not-allowed') {
    return 'Trình duyệt chưa cấp quyền microphone. Hãy cho phép truy cập mic rồi thử lại.';
  }
  if (code === 'audio-capture') return 'Không tìm thấy microphone hoặc mic đang bị chiếm dụng.';
  if (code === 'no-speech') return 'Không nghe thấy giọng nói. Đợi hiện "Đang nghe..." rồi nói lại gần mic hơn.';
  if (code === 'network') return 'Không kết nối được dịch vụ nhận diện giọng nói của trình duyệt.';
  return `Lỗi nhận diện giọng nói: ${code}`;
}

export function useVoiceRecognition(onFinal: (transcript: string) => void) {
  const [supported] = useState(() => recognitionConstructor() !== null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const onFinalRef = useRef(onFinal);
  const finalRef = useRef('');
  const retryRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryStartRef = useRef<() => void>(() => {});

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const stop = useCallback(() => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    recognitionRef.current?.stop();
  }, []);

  const begin = useCallback((isRetry: boolean) => {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      setError('Trình duyệt này không hỗ trợ nhận diện giọng nói. Hãy dùng Chrome hoặc Edge.');
      return;
    }

    if (!isRetry) retryRef.current = 0;
    recognitionRef.current?.stop();
    const recognition = new Constructor();
    recognition.lang = 'vi-VN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    finalRef.current = '';
    setError(null);
    setTranscript('');

    recognition.onresult = (event) => {
      let finalText = finalRef.current;
      let interimText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const alternative = event.results[index][0];
        if (!alternative) continue;
        if (event.results[index].isFinal) finalText += alternative.transcript;
        else interimText += alternative.transcript;
      }
      finalRef.current = finalText;
      setTranscript(`${finalText}${interimText}`.trim());
      if (finalText.trim()) {
        const command = finalText.trim();
        finalRef.current = '';
        recognition.stop();
        onFinalRef.current(command);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'no-speech' && retryRef.current < 1 && !finalRef.current) {
        retryRef.current += 1;
        setError('Không nghe thấy giọng nói. Đang nghe lại...');
        retryTimerRef.current = setTimeout(() => retryStartRef.current(), 500);
        return;
      }
      setError(errorMessage(event.error));
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError('Không thể bật microphone. Hãy thử lại.');
      setListening(false);
    }
  }, []);

  const start = useCallback(() => begin(false), [begin]);

  useEffect(() => {
    retryStartRef.current = () => begin(true);
  }, [begin]);

  useEffect(() => () => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    recognitionRef.current?.stop();
  }, []);

  return { supported, listening, transcript, error, start, stop };
}
