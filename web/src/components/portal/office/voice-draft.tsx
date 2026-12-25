"use client";

import { useEffect, useRef, useState } from "react";

import { isRecord, OfficeError, officeCall, one, type OfficeRecord } from "@/components/portal/office/api";
import { useOffice } from "@/components/portal/office/ui";
import { heardText, HoldRecorder, VOICE_TEXT, type VoicePhase } from "@/lib/voice-recorder";

const LABEL: Record<VoicePhase | "sending", string> = {
  idle: "Basılı tut ve konuş",
  asking: "Mikrofon açılıyor…",
  recording: "Dinleniyor… Bitince bırakın",
  sending: "Taslak hazırlanıyor…",
};

const TITLE = { portfolio: "Sesli ilan girişi", demand: "Sesli talep girişi" };

type SpeechResultLike = { isFinal: boolean; 0: { transcript: string } };
type SpeechEventLike = { resultIndex: number; results: ArrayLike<SpeechResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function speechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const host = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}

/** Hold to record, release to turn the speech into form fields. Typed text works too. */
export function VoiceDraft({ kind, onResolved }: { kind: "portfolio" | "demand"; onResolved: (resolved: OfficeRecord) => void }) {
  const { officeId, notice } = useOffice();
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [transcript, setTranscript] = useState("");
  const [liveSupported, setLiveSupported] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<HoldRecorder | null>(null);
  const speech = useRef<SpeechRecognitionLike | null>(null);
  const listening = useRef(false);
  const finalLive = useRef("");
  const startedAt = useRef(0);
  const resolve = useRef<(input: { audio: Blob; fileName: string } | { text: string }) => void>(() => {});

  async function send(input: { audio: Blob; fileName: string } | { text: string }) {
    setSending(true);
    setMessage("");
    try {
      const path = kind === "portfolio" ? "portfolios/voice-draft" : "demands/voice-draft";
      let payload: OfficeRecord;
      if ("audio" in input) {
        const form = new FormData();
        form.append("audio", input.audio, input.fileName);
        payload = await officeCall(path, officeId, { method: "POST", form });
      } else {
        payload = await officeCall(path, officeId, { method: "POST", body: { transcript: input.text } });
      }
      const row = one(payload);
      if (typeof row?.transcript === "string" && row.transcript.trim() !== "") setTranscript(row.transcript);
      const fields = row && isRecord(row.resolved)
        ? { ...row.resolved, ambiguities: row.ambiguities, skipped: row.skipped, warnings: row.warnings }
        : row;
      if (!fields) throw new Error(VOICE_TEXT.failed);
      // Raw speech may name the owner; it is not a listing description.
      const resolved = fields.description === row?.transcript ? { ...fields, description: null } : fields;
      notice("Taslak forma dolduruldu. Alanları kontrol edin.");
      onResolved(resolved);
    } catch (error) {
      // Keep what was said, so it can be corrected and sent as text.
      const heard = "audio" in input && error instanceof OfficeError ? heardText(error.data) : "";
      if (heard) setTranscript(heard);
      setMessage(error instanceof OfficeError && error.message.trim() ? error.message : VOICE_TEXT.failed);
    } finally {
      setSending(false);
    }
  }

  function stopLive() {
    listening.current = false;
    const active = speech.current;
    speech.current = null;
    if (!active) return;
    active.onend = null;
    active.onresult = null;
    try {
      active.stop();
    } catch {
      // already stopped
    }
  }

  function startLive() {
    const Ctor = speechRecognitionCtor();
    if (!Ctor) {
      setLiveSupported(false);
      return;
    }
    setLiveSupported(true);
    finalLive.current = "";
    listening.current = true;
    const recognition = new Ctor();
    recognition.lang = "tr-TR";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) finalLive.current = (finalLive.current + " " + piece).trim();
        else interim += piece;
      }
      const shown = (finalLive.current + " " + interim).trim();
      if (shown) setTranscript(shown);
    };
    recognition.onerror = () => {
      // Canlı yazı gelmezse kayıt yine sunucuya gider; süre göstergesi kalır.
      setLiveSupported(false);
    };
    recognition.onend = () => {
      if (!listening.current || speech.current !== recognition) return;
      try {
        recognition.start();
      } catch {
        // yeniden başlatılamazsa canlı yazı durur, kayıt sürer
      }
    };
    speech.current = recognition;
    try {
      recognition.start();
    } catch {
      setLiveSupported(false);
    }
  }

  useEffect(() => {
    resolve.current = (input) => void send(input);
  });

  useEffect(() => {
    setLiveSupported(speechRecognitionCtor() !== null);
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    startedAt.current = Date.now();
    setElapsed(0);
    startLive();
    const tick = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 250);
    return () => {
      window.clearInterval(tick);
      stopLive();
    };
    // startLive/stopLive only touch refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    const hold = new HoldRecorder({
      onPhase: setPhase,
      onMessage: setMessage,
      onAudio: (audio, fileName) => resolve.current({ audio, fileName }),
    });
    recorder.current = hold;
    const release = () => hold.release();
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    return () => {
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      hold.dispose();
    };
  }, []);

  function press() {
    setMessage("");
    setTranscript("");
    void recorder.current?.press();
  }

  const release = () => recorder.current?.release();
  const state = sending ? "sending" : phase;
  const buttonLabel = state === "recording" && !liveSupported
    ? "Dinleniyor… " + formatElapsed(elapsed)
    : LABEL[state];

  return (
    <section className="glass-card" data-screen={kind === "portfolio" ? "portfolio-voice" : "demand-voice"}>
      <h3>{TITLE[kind]}</h3>
      <p className="glass-muted">Düğmeyi basılı tutarak konuşun. Konuştuklarınız yazı olarak görünür. Bıraktığınızda kayıt durur ve form doldurulur.</p>
      {kind === "demand" ? <p className="glass-muted">Örnek: «Ayşe Yılmaz için Kadıköy’de satılık 3+1 daire arıyoruz, bütçesi en fazla 8 milyon.»</p> : null}
      <button
        className="voice-hold"
        type="button"
        data-phase={state}
        aria-pressed={phase === "recording"}
        aria-busy={sending}
        disabled={sending}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") release();
        }}
        onBlur={release}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M6 11a6 6 0 0 0 12 0M12 17v4M8 21h8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span aria-live="polite">{buttonLabel}</span>
      </button>
      {phase === "recording" && !liveSupported ? <p className="glass-muted" role="status">Dinleniyor… {formatElapsed(elapsed)}</p> : null}
      {message ? <p className="glass-notice" data-tone={message === VOICE_TEXT.ready ? undefined : "error"} role="alert">{message}</p> : null}
      <textarea value={transcript} placeholder="Konuşma metni burada görünür. İsterseniz yazabilirsiniz." aria-label="Konuşma metni" onChange={(event) => setTranscript(event.target.value)} />
      <div className="glass-actions">
        <button className="glass-btn-lite" type="button" disabled={sending || transcript.trim().length < 3} onClick={() => void send({ text: transcript })}>Metinden doldur</button>
      </div>
    </section>
  );
}
